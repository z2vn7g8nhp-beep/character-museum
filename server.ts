import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractJsonObject(rawText: string): Record<string, unknown> {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('Model response did not contain a valid JSON object.');
  }
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
}

interface GroundedSourceItem {
  title: string;
  url: string;
  sourceType: 'official' | 'primary_work' | 'creator_interview' | 'wiki_community' | 'secondary_analysis';
  credibility: 'verified' | 'primary' | 'community' | 'unverified';
}

function classifySourceUrl(url: string, title: string): GroundedSourceItem {
  const lower = `${url} ${title}`.toLowerCase();
  if (lower.includes('fandom.com') || lower.includes('wikia') || lower.includes('wiki')) {
    return {
      title: title || url,
      url,
      sourceType: 'wiki_community',
      credibility: 'community',
    };
  }
  if (
    lower.includes('marvel.com') ||
    lower.includes('dc.com') ||
    lower.includes('starwars.com') ||
    lower.includes('imdb.com') ||
    lower.includes('sony') ||
    lower.includes('warnerbros') ||
    lower.includes('official')
  ) {
    return {
      title: title || url,
      url,
      sourceType: 'official',
      credibility: 'verified',
    };
  }
  if (lower.includes('interview') || lower.includes('variety') || lower.includes('hollywoodreporter')) {
    return {
      title: title || url,
      url,
      sourceType: 'creator_interview',
      credibility: 'verified',
    };
  }
  return {
    title: title || url,
    url,
    sourceType: 'secondary_analysis',
    credibility: 'community',
  };
}

function extractGroundingSources(response: {
  candidates?: Array<{
    groundingMetadata?: {
      groundingChunks?: Array<{
        web?: {uri?: string; title?: string};
      }>;
      webSearchQueries?: string[];
    };
  }>;
}): {sources: GroundedSourceItem[]; searchQueries: string[]} {
  const metadata = response.candidates?.[0]?.groundingMetadata;
  const chunks = metadata?.groundingChunks ?? [];
  const seen = new Set<string>();
  const sources: GroundedSourceItem[] = [];

  for (const chunk of chunks) {
    const uri = chunk.web?.uri?.trim();
    if (!uri || seen.has(uri)) continue;
    if (!uri.startsWith('https://') && !uri.startsWith('http://')) continue;
    seen.add(uri);
    sources.push(classifySourceUrl(uri, chunk.web?.title?.trim() || uri));
  }

  return {
    sources,
    searchQueries: metadata?.webSearchQueries ?? [],
  };
}

function isValidGithubSegment(val: string): boolean {
  return typeof val === 'string' && val.length >= 1 && val.length <= 100 && /^[a-zA-Z0-9._-]+$/.test(val);
}

function isValidGithubFilePath(val: string): boolean {
  if (typeof val !== 'string' || val.length < 1 || val.length > 200) return false;
  if (val.includes('..') || val.startsWith('/')) return false;
  return /^[a-zA-Z0-9._/-]+$/.test(val);
}

function formatGeminiError(error: unknown, fallbackLabel: string): {status: number; message: string; code: string} {
  const raw = error instanceof Error ? error.message : String(error || '');
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED') || raw.toLowerCase().includes('quota')) {
    return {
      status: 429,
      code: 'GEMINI_QUOTA_EXCEEDED',
      message:
        '当前服务端 Gemini API 配额已达上限（429 RESOURCE_EXHAUSTED），请在 Google AI Studio 配额与计费面板检查可用额度后重试。',
    };
  }
  if (raw.includes('401') || raw.includes('403') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      code: 'GEMINI_AUTH_ERROR',
      message: '服务端 GEMINI_API_KEY 无效或权限不足，请检查 AI Studio Secrets 配置。',
    };
  }
  return {
    status: 502,
    code: 'RESEARCH_FAILED',
    message: `${fallbackLabel}：${raw.slice(0, 240)}`,
  };
}

async function generateGroundedWithFallback(
  ai: GoogleGenAI,
  prompt: string,
  systemInstruction: string,
) {
  const candidateModels = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  let lastError: unknown;
  for (const model of candidateModels) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          tools: [{googleSearch: {}}],
          systemInstruction,
        },
      });
      return {response, modelUsed: model};
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('404')) {
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

async function createServer() {
  const app = express();
  app.use(express.json({limit: '4mb'}));

  app.get('/api/health', (_req, res) => {
    const ai = getGeminiClient();
    res.json({
      ok: true,
      geminiConfigured: Boolean(ai),
      groundingCapability: Boolean(ai),
    });
  });

  // Step 1: Identify character & detect distinct versions / separate mantle bearers
  app.post('/api/research/disambiguate', async (req, res) => {
    try {
      const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 160) : '';
      const workHint = typeof req.body?.workHint === 'string' ? req.body.workHint.trim().slice(0, 160) : '';
      if (!query) {
        return res.status(400).json({error: '请输入人物名称（例如：Peter Parker / Spider-Man / Paul Atreides）。'});
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: '服务端未检测到可用的 GEMINI_API_KEY，当前环境无法执行 AI 联网研究。请在 AI Studio Settings > Secrets 中配置后重试。',
          code: 'GEMINI_NOT_CONFIGURED',
        });
      }

      const prompt = `你是一名严谨的跨媒体虚构人物档案馆研究员。请使用 Google Search 核实并识别用户输入的虚构人物："${query}"${workHint ? `（作品/宇宙提示：${workHint}）` : ''}。

重要原则：
1. 严格区分「同名不同人物」（例如 Peter Parker 与 Miles Morales 都曾担任 Spider-Man，但他们是完全独立的人物身份）以及「同一人物的不同宇宙/改编版本」（例如 Peter Parker — MCU Version、Raimi Trilogy Version、Earth-616 Comics Version、Insomniac Games Version）。
2. 只列出真实存在且有可靠依据的著名版本，切勿编造不存在的作品或版本。
3. 严格输出纯 JSON 对象（不要加多余说明文字），格式如下：
{
  "queryRecognized": true,
  "note": "简短说明识别结果与版本区分提示",
  "candidates": [
    {
      "canonicalNameZh": "中文规范名",
      "canonicalNameEn": "English Canonical Name",
      "originalName": "原名（若与英文一致可重复）",
      "mantleOrTitle": "称号/身份（如有，如 Spider-Man）",
      "versionLabel": "清晰版本名称（如 MCU Version / Raimi Trilogy Version / Frank Herbert Novel Version）",
      "franchiseNameZh": "IP/系列中文名",
      "franchiseNameEn": "Franchise English Name",
      "universeName": "所属宇宙（如 Earth-199999 / Earth-96283 / Dune Film Continuity）",
      "continuityName": "连续性名称",
      "primaryMedium": "Film | TV Series | Comic | Animation | Video Game | Novel",
      "firstAppearance": "首次登场作品及年份",
      "distinguishingSummary": "一句话说明该版本与其他版本的核心区别"
    }
  ]
}`;

      const {response, modelUsed} = await generateGroundedWithFallback(
        ai,
        prompt,
        'You are a meticulous archival researcher for a fictional character encyclopedia. Always use Google Search grounding to verify facts, never fabricate versions or citations, and return strictly valid JSON.',
      );

      const rawText = response.text ?? '';
      const parsed = extractJsonObject(rawText);
      const {sources, searchQueries} = extractGroundingSources(response);

      return res.json({
        ...parsed,
        modelUsed,
        searchGrounded: sources.length > 0 || searchQueries.length > 0,
        searchQueries,
        groundingSources: sources,
      });
    } catch (error) {
      console.error('[AI Research Disambiguate Error]', error);
      const formatted = formatGeminiError(error, 'AI 联网检索失败');
      return res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
      });
    }
  });

  // Step 2: Deep grounded research for a specific character version
  app.post('/api/research/character', async (req, res) => {
    try {
      const characterName = typeof req.body?.characterName === 'string' ? req.body.characterName.trim().slice(0, 160) : '';
      const versionLabel = typeof req.body?.versionLabel === 'string' ? req.body.versionLabel.trim().slice(0, 160) : '';
      const franchiseHint = typeof req.body?.franchiseHint === 'string' ? req.body.franchiseHint.trim().slice(0, 160) : '';
      const universeHint = typeof req.body?.universeHint === 'string' ? req.body.universeHint.trim().slice(0, 160) : '';
      const languagePref = req.body?.language === 'en' ? 'English' : '简体中文（保留关键英文专有名词与原作片名）';

      if (!characterName || !versionLabel) {
        return res.status(400).json({error: '请提供人物名称及明确的人物版本（例如：Peter Parker / MCU Version）。'});
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: '服务端未配置 GEMINI_API_KEY，无法执行联网研究。',
          code: 'GEMINI_NOT_CONFIGURED',
        });
      }

      const prompt = `请使用 Google Search 联网检索官方资料、原作设定、主创访谈以及可靠社区 Wiki（可作为交叉核对参考，严禁整段照搬复制），用你自己的编辑语言为以下特定版本撰写高质量人物百科档案：

目标人物：${characterName}
目标版本：${versionLabel}
${franchiseHint ? `所属系列：${franchiseHint}` : ''}
${universeHint ? `所属宇宙/连续性：${universeHint}` : ''}
输出语言：${languagePref}

严格遵守档案馆研究规范：
1. 严禁混淆不同连续性或不同版本的剧情、关系、能力与出场记录。
2. 严禁为了填满栏目而编造资料。如果某一栏目缺乏可靠资料，请将 content 留空字符串 "" 并设 status 为 "missing"，在 verificationNote 说明待补充原因。
3. 严禁虚构引用、链接或台词。区分「官方设定/原作呈现」与「二手/社区参考」，不确定的细节必须标明待核实。
4. 切勿声称已完成全面搜集，应客观标注当前研究范围与局限。
5. 严格返回纯 JSON 对象，结构如下：
{
  "canonicalNameZh": "中文名",
  "canonicalNameEn": "English Name",
  "originalName": "原名",
  "mantleOrTitle": "称号/身份",
  "versionLabel": "${versionLabel}",
  "franchise": { "nameZh": "", "nameEn": "", "description": "" },
  "universe": { "nameZh": "", "nameEn": "", "designation": "", "description": "" },
  "continuity": { "name": "", "medium": "", "description": "" },
  "primaryMedium": "Film | TV Series | Comic | Animation | Video Game | Novel",
  "aliases": [{ "name": "别名", "kind": "codename | title | former | nickname" }],
  "species": [{ "nameZh": "", "nameEn": "" }],
  "organizations": [{ "nameZh": "", "nameEn": "", "description": "" }],
  "creators": [{ "name": "", "role": "" }],
  "performers": [{ "name": "", "medium": "", "notes": "" }],
  "firstAppearance": { "titleZh": "", "titleEn": "", "workType": "film | tv_series | comic_series | game | novel", "releaseYear": "" },
  "researchScopeNote": "客观说明本次联网检索覆盖的资料范围与仍需人工核实的点",
  "sections": {
    "overview": { "content": "", "status": "verified | partial | unverified | missing", "evidenceLevel": "official | primary_work | community | interpretation", "verificationNote": "" },
    "identity": { "content": "", "status": "verified | partial | unverified | missing", "evidenceLevel": "official | primary_work | community | interpretation", "verificationNote": "" },
    "appearance": { "content": "", "status": "verified | partial | unverified | missing", "evidenceLevel": "official | primary_work | community | interpretation", "verificationNote": "" },
    "personality": { "content": "", "status": "verified | partial | unverified | missing", "evidenceLevel": "official | primary_work | community | interpretation", "verificationNote": "" },
    "biography": { "content": "", "status": "verified | partial | unverified | missing", "evidenceLevel": "official | primary_work | community | interpretation", "verificationNote": "" },
    "powers": { "content": "", "status": "verified | partial | unverified | missing", "evidenceLevel": "official | primary_work | community | interpretation", "verificationNote": "" },
    "equipment": { "content": "", "status": "verified | partial | unverified | missing", "evidenceLevel": "official | primary_work | community | interpretation", "verificationNote": "" },
    "relationships": { "content": "", "status": "verified | partial | unverified | missing", "evidenceLevel": "official | primary_work | community | interpretation", "verificationNote": "" },
    "timeline": { "content": "", "status": "verified | partial | unverified | missing", "evidenceLevel": "official | primary_work | community | interpretation", "verificationNote": "" },
    "appearances": { "content": "", "status": "verified | partial | unverified | missing", "evidenceLevel": "official | primary_work | community | interpretation", "verificationNote": "" },
    "quotes": { "content": "", "status": "verified | partial | unverified | missing", "evidenceLevel": "official | primary_work | community | interpretation", "verificationNote": "" },
    "behindTheScenes": { "content": "", "status": "verified | partial | unverified | missing", "evidenceLevel": "official | primary_work | community | interpretation", "verificationNote": "" },
    "trivia": { "content": "", "status": "verified | partial | unverified | missing", "evidenceLevel": "official | primary_work | community | interpretation", "verificationNote": "" },
    "sources": { "content": "", "status": "verified | partial | unverified | missing", "evidenceLevel": "official | primary_work | community | interpretation", "verificationNote": "" }
  },
  "abilitiesList": [{ "name": "", "category": "", "description": "" }],
  "equipmentList": [{ "name": "", "category": "", "description": "" }],
  "relationshipsList": [{ "targetDisplayName": "", "relationType": "", "description": "" }],
  "timelineList": [{ "eraOrDate": "", "title": "", "description": "" }],
  "appearancesList": [{ "workTitleZh": "", "workTitleEn": "", "workType": "film | tv_series | comic_series | game | novel", "releaseYear": "", "role": "Protagonist | Supporting | Cameo", "notes": "" }],
  "unverifiedClaims": ["列出仍需人工复核的条目"]
}`;

      const {response, modelUsed} = await generateGroundedWithFallback(
        ai,
        prompt,
        'You are a senior archival encyclopedist. Synthesize verified facts in your own editorial prose using Google Search grounding. Never copy wiki articles verbatim. Never invent facts, quotes, or URLs. Leave missing sections empty with status "missing". Return strictly valid JSON.',
      );

      const rawText = response.text ?? '';
      const parsed = extractJsonObject(rawText);
      const {sources, searchQueries} = extractGroundingSources(response);

      return res.json({
        draft: parsed,
        modelUsed,
        searchGrounded: sources.length > 0 || searchQueries.length > 0,
        searchQueries,
        groundingSources: sources,
        researchedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error('[AI Research Character Error]', error);
      const formatted = formatGeminiError(error, 'AI 人物研究请求失败');
      return res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
      });
    }
  });

  // GitHub Repository Backup Sync (Push / Pull JSON snapshot strictly against api.github.com)
  app.post('/api/github/sync', async (req, res) => {
    try {
      const action = req.body?.action === 'pull' ? 'pull' : 'push';
      const owner = typeof req.body?.owner === 'string' ? req.body.owner.trim() : '';
      const repo = typeof req.body?.repo === 'string' ? req.body.repo.trim() : '';
      const branch = typeof req.body?.branch === 'string' && req.body.branch.trim() ? req.body.branch.trim() : 'main';
      const filePath =
        typeof req.body?.filePath === 'string' && req.body.filePath.trim()
          ? req.body.filePath.trim()
          : 'character-archive-backup.json';
      const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';

      if (!isValidGithubSegment(owner) || !isValidGithubSegment(repo) || !isValidGithubSegment(branch)) {
        return res.status(400).json({error: 'GitHub 仓库所有者、仓库名或分支名格式无效。'});
      }
      if (!isValidGithubFilePath(filePath)) {
        return res.status(400).json({error: '备份文件路径格式无效（仅支持相对路径如 backups/archive.json）。'});
      }
      if (!token) {
        return res.status(400).json({error: '请提供具有仓库 contents 读写权限的 GitHub Personal Access Token（仅用于本次请求，不会被服务端保存）。'});
      }

      const encodedPath = filePath
        .split('/')
        .map((seg: string) => encodeURIComponent(seg))
        .join('/');
      const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`;

      const ghHeaders = {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'character-archive-sync',
      };

      if (action === 'pull') {
        const getResp = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, {
          headers: ghHeaders,
        });
        if (!getResp.ok) {
          const errBody = await getResp.text();
          return res.status(getResp.status).json({
            error: `GitHub 拉取失败 (${getResp.status})：${errBody.slice(0, 200)}`,
          });
        }
        const fileData = (await getResp.json()) as {content?: string; sha?: string; html_url?: string};
        if (!fileData.content) {
          return res.status(404).json({error: '仓库中未找到有效的备份文件内容。'});
        }
        const decoded = Buffer.from(fileData.content.replace(/\n/g, ''), 'base64').toString('utf8');
        const snapshot = JSON.parse(decoded);
        return res.json({
          ok: true,
          action: 'pull',
          sha: fileData.sha,
          htmlUrl: fileData.html_url,
          snapshot,
        });
      }

      const snapshot = req.body?.snapshot;
      if (!snapshot || typeof snapshot !== 'object') {
        return res.status(400).json({error: '缺少要同步的档案馆 JSON 快照数据。'});
      }

      // Check existing SHA so GitHub updates the file cleanly
      let existingSha: string | undefined;
      const headResp = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, {
        headers: ghHeaders,
      });
      if (headResp.ok) {
        const existingFile = (await headResp.json()) as {sha?: string};
        existingSha = existingFile.sha;
      }

      const contentBase64 = Buffer.from(JSON.stringify(snapshot, null, 2), 'utf8').toString('base64');
      const putResp = await fetch(apiUrl, {
        method: 'PUT',
        headers: {
          ...ghHeaders,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: `chore(archive): sync Character Archive snapshot (${new Date().toISOString()})`,
          content: contentBase64,
          branch,
          ...(existingSha ? {sha: existingSha} : {}),
        }),
      });

      if (!putResp.ok) {
        const errBody = await putResp.text();
        return res.status(putResp.status).json({
          error: `GitHub 推送失败 (${putResp.status})：${errBody.slice(0, 240)}`,
        });
      }

      const putData = (await putResp.json()) as {content?: {html_url?: string; sha?: string}; commit?: {sha?: string}};
      return res.json({
        ok: true,
        action: 'push',
        commitSha: putData.commit?.sha,
        htmlUrl: putData.content?.html_url,
      });
    } catch (error) {
      console.error('[GitHub Sync Error]', error);
      const message = error instanceof Error ? error.message : 'GitHub 同步失败';
      return res.status(502).json({error: message});
    }
  });

  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Character Archive server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
