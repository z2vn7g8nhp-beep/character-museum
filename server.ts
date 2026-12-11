import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI, ThinkingLevel} from '@google/genai';
import {
  buildFandomApiBase,
  buildFandomPageUrl,
  htmlFragmentToPlainText,
  mapFandomArticleToDraft,
  normalizeFandomLang,
  normalizeFandomSubdomain,
  parseFandomUrl,
} from './src/utils/fandomParser';
import {
  cleanFandomCitationTags,
  splitTextIntoTranslationChunks,
} from './src/utils/translationUtils';
import {
  buildImageProxyUrl,
  buildPortraitSearchQueries,
  inferTvShowQueries,
  isAllowedProxyContentType,
  isAllowedProxyImageUrl,
  matchSuperheroCatalog,
  MAX_PROXY_IMAGE_BYTES,
  optimizeFandomImageUrl,
  type SuperheroCatalogEntry,
} from './src/utils/imageProxy';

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

function isRetryableGeminiError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error || '');
  const lower = msg.toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    lower.includes('quota') ||
    msg.includes('404') ||
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    lower.includes('high demand') ||
    lower.includes('overloaded')
  );
}

interface LiveReferenceBundle {
  contextText: string;
  sources: GroundedSourceItem[];
  searchQueries: string[];
}

async function querySingleWikipedia(
  lang: 'en' | 'zh',
  searchTerm: string,
): Promise<{snippets: string[]; sources: GroundedSourceItem[]}> {
  const endpoint = `https://${lang}.wikipedia.org/w/api.php`;
  const searchParams = new URLSearchParams({
    action: 'query',
    list: 'search',
    srsearch: searchTerm,
    srlimit: '3',
    format: 'json',
  });

  const searchResp = await fetch(`${endpoint}?${searchParams.toString()}`, {
    headers: {'User-Agent': 'CharacterArchive/1.0 (Archival Reference Tool)'},
    signal: AbortSignal.timeout(5000),
  });
  if (!searchResp.ok) return {snippets: [], sources: []};
  const searchJson = (await searchResp.json()) as {
    query?: {search?: Array<{pageid: number; title: string; snippet?: string}>};
  };
  const hits = searchJson.query?.search ?? [];
  if (hits.length === 0) return {snippets: [], sources: []};

  const pageIds = hits.map((h) => String(h.pageid)).join('|');
  const detailParams = new URLSearchParams({
    action: 'query',
    prop: 'extracts|info',
    inprop: 'url',
    exintro: '1',
    explaintext: '1',
    exchars: '1400',
    pageids: pageIds,
    format: 'json',
  });
  const detailResp = await fetch(`${endpoint}?${detailParams.toString()}`, {
    headers: {'User-Agent': 'CharacterArchive/1.0 (Archival Reference Tool)'},
    signal: AbortSignal.timeout(5000),
  });
  if (!detailResp.ok) return {snippets: [], sources: []};
  const detailJson = (await detailResp.json()) as {
    query?: {
      pages?: Record<string, {title?: string; fullurl?: string; extract?: string}>;
    };
  };
  const pages = Object.values(detailJson.query?.pages ?? {});
  const snippets: string[] = [];
  const sources: GroundedSourceItem[] = [];

  for (const page of pages) {
    const title = page.title?.trim();
    const url = page.fullurl?.trim();
    const extract = page.extract?.trim();
    if (!title || !url || !url.startsWith(`https://${lang}.wikipedia.org/`)) continue;
    sources.push({
      title: `Wikipedia (${lang.toUpperCase()}) — ${title}`,
      url,
      sourceType: 'wiki_community',
      credibility: 'community',
    });
    if (extract) {
      snippets.push(`### ${title}\nURL: ${url}\n${extract}`);
    }
  }
  return {snippets, sources};
}

async function fetchWikipediaLiveReferences(query: string, hint = ''): Promise<LiveReferenceBundle> {
  const combined = [query.trim(), hint.trim()].filter(Boolean).join(' ').slice(0, 140);
  if (!combined) return {contextText: '', sources: [], searchQueries: []};

  const hasCjk = /[\u4e00-\u9fff]/.test(combined);
  const langs: Array<'en' | 'zh'> = hasCjk ? ['zh', 'en'] : ['en'];

  const results = await Promise.allSettled(langs.map((lang) => querySingleWikipedia(lang, combined)));
  const snippets: string[] = [];
  const sources: GroundedSourceItem[] = [];
  const seenUrls = new Set<string>();

  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    for (const s of r.value.snippets) snippets.push(s);
    for (const src of r.value.sources) {
      if (!seenUrls.has(src.url)) {
        seenUrls.add(src.url);
        sources.push(src);
      }
    }
  }

  return {
    contextText: snippets.slice(0, 5).join('\n\n'),
    sources: sources.slice(0, 6),
    searchQueries: [combined],
  };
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
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.toLowerCase().includes('high demand')) {
    return {
      status: 503,
      code: 'GEMINI_TEMPORARILY_BUSY',
      message: '上游 Gemini 模型服务当前处于高负载拥挤状态（503），请稍等数秒后点击重试。',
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

let googleSearchQuotaBlockedUntil = 0;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`503 UNAVAILABLE: ${label} timed out after ${ms}ms`)), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

async function generateGroundedWithFallback(
  ai: GoogleGenAI,
  prompt: string,
  systemInstruction: string,
  searchTerm: string,
  searchHint = '',
) {
  const candidateModels = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];
  let lastError: unknown;

  // Tier 1 & 2: Native Google Search Grounding (skipped briefly if 429 quota was recently hit)
  if (Date.now() >= googleSearchQuotaBlockedUntil) {
    let sawSearchQuota = false;
    for (const model of candidateModels) {
      try {
        const response = await withTimeout(
          ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              tools: [{googleSearch: {}}],
              systemInstruction,
            },
          }),
          15000,
          `${model} search grounding`,
        );
        const {sources, searchQueries} = extractGroundingSources(response);
        return {
          response,
          modelUsed: model,
          groundingMode: 'google_search' as const,
          sources,
          searchQueries,
        };
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err || '');
        if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
          sawSearchQuota = true;
        }
        if (isRetryableGeminiError(err)) {
          continue;
        }
        throw err;
      }
    }
    if (sawSearchQuota) {
      googleSearchQuotaBlockedUntil = Date.now() + 15 * 60 * 1000;
    }
  }

  // Tier 3: Live Wikipedia API References + Gemini JSON Synthesis (fast & quota-friendly)
  const liveRefs = await fetchWikipediaLiveReferences(searchTerm, searchHint);
  const augmentedPrompt = liveRefs.contextText
    ? `${prompt}\n\n以下是服务端实时检索到的公开百科参考摘要（请仅以这些真实参考与已核实原作事实为依据，切勿编造 URL）：\n${liveRefs.contextText}`
    : prompt;

  for (const model of candidateModels) {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: augmentedPrompt,
          config: {
            responseMimeType: 'application/json',
            systemInstruction,
          },
        }),
        22000,
        `${model} synthesis`,
      );
      return {
        response,
        modelUsed: model,
        groundingMode: (liveRefs.sources.length > 0 ? 'wikipedia_live' : 'model_knowledge') as
          | 'wikipedia_live'
          | 'model_knowledge',
        sources: liveRefs.sources,
        searchQueries: liveRefs.searchQueries,
      };
    } catch (err) {
      lastError = err;
      if (isRetryableGeminiError(err)) {
        continue;
      }
      throw err;
    }
  }

  const quotaErr = new Error(
    lastError instanceof Error ? lastError.message : String(lastError || 'Quota exceeded'),
  ) as Error & {fallbackReferences?: GroundedSourceItem[]};
  quotaErr.fallbackReferences = liveRefs.sources;
  throw quotaErr;
}

interface TranslationContext {
  characterName?: string;
  sectionLabel?: string;
  franchise?: string;
}

async function translateChunkWithMachineApi(chunk: string, targetLang = 'zh-CN'): Promise<string> {
  const params = new URLSearchParams({
    client: 'gtx',
    sl: 'auto',
    tl: targetLang,
    dt: 't',
    q: chunk,
  });
  const resp = await fetch(`https://translate.googleapis.com/translate_a/single?${params.toString()}`, {
    headers: {'User-Agent': 'Mozilla/5.0 (compatible; CharacterArchive/1.0)'},
    signal: AbortSignal.timeout(10000),
  });
  if (!resp.ok) {
    throw new Error(`Machine translation HTTP ${resp.status}`);
  }
  const data = (await resp.json()) as unknown[];
  if (!Array.isArray(data) || !Array.isArray(data[0])) {
    throw new Error('Unexpected machine translation payload');
  }
  const segments = data[0] as Array<[string?, ...unknown[]]>;
  return segments
    .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
    .join('')
    .trim();
}

async function translateTextWithMachineFallback(text: string): Promise<string> {
  // Keep chunks under ~1200 chars for reliable GET URL length limits
  const chunks = splitTextIntoTranslationChunks(text, 1200);
  const translatedChunks: string[] = [];
  for (const chunk of chunks) {
    const out = await translateChunkWithMachineApi(chunk, 'zh-CN');
    translatedChunks.push(out || chunk);
  }
  return translatedChunks.join('\n\n');
}

async function translateTextWithGemini(
  ai: GoogleGenAI,
  text: string,
  context: TranslationContext = {},
): Promise<{translatedText: string; modelUsed: string}> {
  const chunks = splitTextIntoTranslationChunks(text, 3200);
  const contextLines = [
    context.characterName ? `人物：${context.characterName}` : '',
    context.franchise ? `所属作品/系列：${context.franchise}` : '',
    context.sectionLabel ? `所属章节：${context.sectionLabel}` : '',
  ]
    .filter(Boolean)
    .join(' | ');

  const systemInstruction =
    'You are a literary and encyclopedic translator for a fictional character archive. Translate English (or other foreign-language) character wiki prose and dialogue quotes faithfully into crisp, natural Simplified Chinese (简体中文). Preserve key proper nouns (character names, aliases, locations, works, universe designations) accurately—keeping original English proper nouns in parentheses on first mention when helpful, or preserving standard Chinese fandom translations. Preserve paragraph breaks and quotation formatting. Output ONLY the translated Simplified Chinese text with no extra commentary, preamble, or markdown fences.';

  const candidateModels = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];
  const translatedChunks: string[] = [];
  let modelUsed = candidateModels[0];

  for (const chunk of chunks) {
    let chunkResult = '';
    let lastErr: unknown;

    for (const model of candidateModels) {
      try {
        const prompt = `${contextLines ? `[档案上下文：${contextLines}]\n\n` : ''}请将以下人物档案内容忠实翻译为自然流畅的简体中文（保留段落结构与台词引号，仅输出译文正文）：\n\n${chunk}`;
        const config =
          model === 'gemini-4-hydrogen'
            ? {
                systemInstruction,
                thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
              }
            : {systemInstruction};
        const resp = await withTimeout(
          ai.models.generateContent({
            model,
            contents: prompt,
            config,
          }),
          20000,
          `${model} section translation`,
        );
        const out = (resp.text ?? '').trim();
        if (out) {
          chunkResult = out;
          modelUsed = model;
          break;
        }
      } catch (err) {
        lastErr = err;
        if (isRetryableGeminiError(err)) continue;
        throw err;
      }
    }

    if (!chunkResult) {
      throw lastErr instanceof Error ? lastErr : new Error('Gemini translation returned empty text');
    }
    translatedChunks.push(chunkResult);
  }

  return {
    translatedText: translatedChunks.join('\n\n'),
    modelUsed,
  };
}

async function translateTextSmart(
  rawText: string,
  options: {
    context?: TranslationContext;
    engine?: 'auto' | 'ai' | 'fast';
    cleanCitations?: boolean;
  } = {},
): Promise<{
  translatedText: string;
  engineUsed: 'gemini' | 'machine';
  modelUsed?: string;
  notice?: string;
}> {
  const prepared = options.cleanCitations !== false ? cleanFandomCitationTags(rawText) : rawText.trim();
  const engine = options.engine || 'auto';

  if (engine === 'fast') {
    const translatedText = await translateTextWithMachineFallback(prepared);
    return {
      translatedText,
      engineUsed: 'machine',
      notice: '已使用快速机翻引擎翻译为简体中文（不消耗 AI 配额）。',
    };
  }

  const ai = getGeminiClient();
  if (ai) {
    try {
      const {translatedText, modelUsed} = await translateTextWithGemini(ai, prepared, options.context);
      return {
        translatedText,
        engineUsed: 'gemini',
        modelUsed,
      };
    } catch (geminiErr) {
      if (engine === 'ai') {
        throw geminiErr;
      }
      try {
        // In 'auto' mode, attempt machine fallback when Gemini is temporarily unavailable
        const translatedText = await translateTextWithMachineFallback(prepared);
        return {
          translatedText,
          engineUsed: 'machine',
          notice: 'AI 精译当前受配额或服务负载限制，已自动切换为快速机翻引擎完成中文翻译。',
        };
      } catch {
        throw geminiErr;
      }
    }
  }

  if (engine === 'ai') {
    throw new Error('403 API_KEY_INVALID: GEMINI_API_KEY not configured');
  }

  const translatedText = await translateTextWithMachineFallback(prepared);
  return {
    translatedText,
    engineUsed: 'machine',
    notice: '未配置 AI 密钥，已自动使用快速机翻引擎完成中文翻译。',
  };
}

interface PortraitLookupCandidate {
  proxyUrl: string;
  sourceLabel: string;
  pageTitle: string;
  pageUrl: string;
  caption: string;
}

async function fetchAllowlistedImage(rawUrl: string): Promise<{buffer: Buffer; contentType: string} | null> {
  let currentUrl = rawUrl.trim();
  if (!isAllowedProxyImageUrl(currentUrl)) return null;

  for (let hop = 0; hop < 4; hop += 1) {
    let parsed: URL;
    try {
      parsed = new URL(currentUrl);
    } catch {
      return null;
    }

    const host = parsed.hostname.toLowerCase();
    const isWikimedia = host === 'upload.wikimedia.org' || host === 'thumb.wikimedia.org';
    // Fandom's Varnish CDN blocks generic bot User-Agent strings with 403, while standard fetch headers succeed.
    const headers: Record<string, string> = isWikimedia
      ? {
          'User-Agent': 'CharacterArchiveApp/1.0 (https://example.com; archival portrait lookup)',
          Accept: 'image/webp,image/png,image/jpeg,image/gif,*/*;q=0.8',
        }
      : {
          Accept: 'image/webp,image/png,image/jpeg,image/gif,*/*;q=0.8',
        };

    const resp = await fetch(currentUrl, {
      headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
    });

    if (resp.status >= 300 && resp.status < 400) {
      const location = resp.headers.get('location');
      if (!location) return null;
      let nextUrl: string;
      try {
        nextUrl = new URL(location, currentUrl).toString();
      } catch {
        return null;
      }
      if (!isAllowedProxyImageUrl(nextUrl)) return null;
      currentUrl = nextUrl;
      continue;
    }

    if (!resp.ok) return null;

    const contentTypeHeader = resp.headers.get('content-type');
    if (!isAllowedProxyContentType(contentTypeHeader)) return null;
    const contentType = (contentTypeHeader || 'image/jpeg').split(';')[0]!.trim().toLowerCase();

    const contentLengthHeader = resp.headers.get('content-length');
    if (contentLengthHeader) {
      const declaredLen = Number(contentLengthHeader);
      if (Number.isFinite(declaredLen) && declaredLen > MAX_PROXY_IMAGE_BYTES) {
        return null;
      }
    }

    if (!resp.body) {
      const ab = await resp.arrayBuffer();
      if (ab.byteLength === 0 || ab.byteLength > MAX_PROXY_IMAGE_BYTES) return null;
      return {buffer: Buffer.from(ab), contentType};
    }

    const reader = resp.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    try {
      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        if (!value) continue;
        totalBytes += value.byteLength;
        if (totalBytes > MAX_PROXY_IMAGE_BYTES) {
          await reader.cancel().catch(() => {});
          return null;
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }

    if (totalBytes === 0) return null;
    return {buffer: Buffer.concat(chunks.map((c) => Buffer.from(c))), contentType};
  }

  return null;
}

let cachedSuperheroCatalog: SuperheroCatalogEntry[] | null = null;
let superheroCatalogPromise: Promise<SuperheroCatalogEntry[]> | null = null;

async function getSuperheroCatalog(): Promise<SuperheroCatalogEntry[]> {
  if (cachedSuperheroCatalog) return cachedSuperheroCatalog;
  if (!superheroCatalogPromise) {
    superheroCatalogPromise = fetch(
      'https://cdn.jsdelivr.net/gh/akabab/superhero-api@0.3.0/api/all.json',
      {signal: AbortSignal.timeout(8000)},
    )
      .then((r) => (r.ok ? (r.json() as Promise<SuperheroCatalogEntry[]>) : []))
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) {
          cachedSuperheroCatalog = list;
          return list;
        }
        return [];
      })
      .catch(() => [])
      .finally(() => {
        superheroCatalogPromise = null;
      });
  }
  return superheroCatalogPromise;
}

async function searchSuperheroPortraits(queries: string[]): Promise<PortraitLookupCandidate[]> {
  const catalog = await getSuperheroCatalog();
  if (catalog.length === 0) return [];
  const hits = matchSuperheroCatalog(catalog, queries);
  const out: PortraitLookupCandidate[] = [];
  for (const hit of hits) {
    const rawImg = hit.images?.lg || hit.images?.md || '';
    const proxyUrl = buildImageProxyUrl(rawImg);
    if (!proxyUrl) continue;
    const publisher = hit.biography?.publisher ? ` · ${hit.biography.publisher}` : '';
    const fullName = hit.biography?.fullName && hit.biography.fullName !== hit.name ? ` (${hit.biography.fullName})` : '';
    out.push({
      proxyUrl,
      sourceLabel: 'SuperHero Archive',
      pageTitle: `${hit.name}${fullName}`,
      pageUrl: 'https://akabab.github.io/superhero-api/',
      caption: `${hit.name}${fullName}${publisher}`,
    });
  }
  return out;
}

function tokenOverlapScore(candidateName: string, targets: string[]): number {
  const candClean = candidateName.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!candClean) return 0;
  const candTokens = candClean.split(' ').filter((t) => t.length >= 3);
  let best = 0;

  for (const rawTarget of targets) {
    const target = rawTarget.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!target || target.length < 3) continue;
    if (candClean === target) return 100;
    if (candClean.includes(target) || target.includes(candClean)) {
      best = Math.max(best, 85);
      continue;
    }
    const targetTokens = target.split(' ').filter((t) => t.length >= 4);
    const shared = targetTokens.filter((t) => candTokens.includes(t));
    if (shared.length >= 2) {
      best = Math.max(best, 80);
    } else if (shared.length === 1 && shared[0]!.length >= 6) {
      // Distinctive surname or codename like "poindexter", "bullseye", "murdock", "atreides"
      best = Math.max(best, 70);
    }
  }
  return best;
}

async function searchTvMazePortraits(params: {
  queries: string[];
  performers?: string[];
  showHints: string[];
}): Promise<PortraitLookupCandidate[]> {
  if (params.showHints.length === 0) return [];
  const matchTargets = [...params.queries, ...(params.performers ?? [])].filter((s) => /[A-Za-z]/.test(s));
  if (matchTargets.length === 0) return [];

  const out: PortraitLookupCandidate[] = [];
  const seenShowIds = new Set<number>();

  for (const showQuery of params.showHints.slice(0, 2)) {
    const searchResp = await fetch(
      `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(showQuery)}`,
      {signal: AbortSignal.timeout(6000)},
    ).catch(() => null);
    if (!searchResp || !searchResp.ok) continue;

    const shows = (await searchResp.json().catch(() => [])) as Array<{
      show?: {id?: number; name?: string; url?: string};
    }>;

    for (const item of shows.slice(0, 2)) {
      const showId = item.show?.id;
      if (!showId || seenShowIds.has(showId)) continue;
      seenShowIds.add(showId);

      const castResp = await fetch(`https://api.tvmaze.com/shows/${showId}/cast`, {
        signal: AbortSignal.timeout(6000),
      }).catch(() => null);
      if (!castResp || !castResp.ok) continue;

      const castList = (await castResp.json().catch(() => [])) as Array<{
        person?: {name?: string; url?: string; image?: {medium?: string; original?: string}};
        character?: {name?: string; url?: string; image?: {medium?: string; original?: string}};
      }>;

      const primaryQueries = params.queries.slice(0, 2);
      const secondaryQueries = params.queries.slice(2);
      const scored: Array<{score: number; cand: PortraitLookupCandidate}> = [];
      for (const entry of castList) {
        const charName = entry.character?.name || '';
        const actorName = entry.person?.name || '';
        const primaryScore = tokenOverlapScore(charName, primaryQueries);
        const actorScore = params.performers?.length ? tokenOverlapScore(actorName, params.performers) : 0;
        const secondaryScore =
          primaryScore === 0 && actorScore === 0 && secondaryQueries.length > 0
            ? Math.min(tokenOverlapScore(charName, secondaryQueries), 75)
            : 0;
        const bestScore = Math.max(
          primaryScore > 0 ? primaryScore + 30 : 0,
          actorScore > 0 ? actorScore + 25 : 0,
          secondaryScore,
        );
        if (bestScore < 70) continue;

        const charImg = entry.character?.image?.original || entry.character?.image?.medium || '';
        const actorImg = entry.person?.image?.original || entry.person?.image?.medium || '';
        const rawImg = charImg || actorImg;
        const proxyUrl = buildImageProxyUrl(rawImg);
        if (!proxyUrl) continue;

        const showTitle = item.show?.name || showQuery;
        scored.push({
          score: charImg ? bestScore + 10 : bestScore,
          cand: {
            proxyUrl,
            sourceLabel: `TVMaze · ${showTitle}`,
            pageTitle: charName || actorName,
            pageUrl: entry.character?.url || entry.person?.url || item.show?.url || 'https://www.tvmaze.com/',
            caption: `${charName || actorName} — ${showTitle} (TVMaze)`,
          },
        });
      }

      scored.sort((a, b) => b.score - a.score);
      for (const s of scored.slice(0, 2)) {
        out.push(s.cand);
      }
    }
  }

  return out;
}

async function searchAniListPortraits(queries: string[]): Promise<PortraitLookupCandidate[]> {
  const englishQueries = queries.filter((q) => /[A-Za-z]/.test(q)).slice(0, 2);
  if (englishQueries.length === 0) return [];

  const out: PortraitLookupCandidate[] = [];
  for (const q of englishQueries) {
    const resp = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: {'Content-Type': 'application/json', Accept: 'application/json'},
      body: JSON.stringify({
        query:
          'query ($s: String) { Page(perPage: 3) { characters(search: $s) { name { full native } siteUrl image { large } } } }',
        variables: {s: q},
      }),
      signal: AbortSignal.timeout(5500),
    }).catch(() => null);
    if (!resp || !resp.ok) continue;

    const json = (await resp.json().catch(() => null)) as {
      data?: {
        Page?: {
          characters?: Array<{
            name?: {full?: string; native?: string};
            siteUrl?: string;
            image?: {large?: string};
          }>;
        };
      };
    } | null;

    for (const ch of json?.data?.Page?.characters ?? []) {
      const fullName = ch.name?.full || '';
      if (tokenOverlapScore(fullName, queries) < 75) continue;
      const rawImg = ch.image?.large || '';
      if (!rawImg || rawImg.includes('default.jpg')) continue;
      const proxyUrl = buildImageProxyUrl(rawImg);
      if (!proxyUrl) continue;
      out.push({
        proxyUrl,
        sourceLabel: 'AniList',
        pageTitle: fullName,
        pageUrl: ch.siteUrl || 'https://anilist.co/',
        caption: `${fullName} — AniList Character Archive`,
      });
    }
    if (out.length > 0) break;
  }

  return out;
}

async function searchWikipediaPageImages(query: string, lang: 'en' | 'zh' = 'en'): Promise<PortraitLookupCandidate[]> {
  const cleaned = query.trim().slice(0, 140);
  if (!cleaned) return [];
  const apiUrl =
    lang === 'zh' ? 'https://zh.wikipedia.org/w/api.php' : 'https://en.wikipedia.org/w/api.php';
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: cleaned,
    gsrlimit: '4',
    prop: 'pageimages|info',
    piprop: 'thumbnail',
    pithumbsize: '500',
    inprop: 'url',
    format: 'json',
  });
  const resp = await fetch(`${apiUrl}?${params.toString()}`, {
    headers: {'User-Agent': 'CharacterArchiveApp/1.0 (https://example.com; archival portrait lookup)'},
    signal: AbortSignal.timeout(6000),
  }).catch(() => null);
  if (!resp || !resp.ok) return [];

  const json = (await resp.json().catch(() => null)) as {
    query?: {
      pages?: Record<
        string,
        {
          index?: number;
          title?: string;
          fullurl?: string;
          thumbnail?: {source?: string; width?: number};
        }
      >;
    };
  } | null;

  const pages = Object.values(json?.query?.pages ?? {})
    .filter((p) => Boolean(p?.thumbnail?.source))
    .sort((a, b) => (a.index ?? 99) - (b.index ?? 99));

  const out: PortraitLookupCandidate[] = [];
  for (const p of pages) {
    const rawImg = p.thumbnail?.source || '';
    if (p.thumbnail?.width && p.thumbnail.width < 120) continue;
    const proxyUrl = buildImageProxyUrl(rawImg);
    if (!proxyUrl) continue;
    const pageTitle = p.title || cleaned;
    out.push({
      proxyUrl,
      sourceLabel: `${lang}.wikipedia.org`,
      pageTitle,
      pageUrl: p.fullurl || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(pageTitle)}`,
      caption: `${pageTitle} — Wikipedia (${lang.toUpperCase()})`,
    });
  }
  return out;
}

async function lookupPortraitCandidates(params: {
  characterNameEn?: string;
  characterNameZh?: string;
  originalName?: string;
  mantleOrTitle?: string;
  aliases?: string[];
  performers?: string[];
  appearances?: string[];
  versionLabel?: string;
  franchise?: string;
  universe?: string;
  sourceUrls?: string[];
}): Promise<PortraitLookupCandidate[]> {
  const candidates: PortraitLookupCandidate[] = [];
  const seenUrls = new Set<string>();
  const addCandidate = (item: PortraitLookupCandidate | null) => {
    if (!item || !item.proxyUrl || seenUrls.has(item.proxyUrl)) return;
    seenUrls.add(item.proxyUrl);
    candidates.push(item);
  };

  const queries = buildPortraitSearchQueries({
    characterNameEn: params.characterNameEn,
    characterNameZh: params.characterNameZh,
    originalName: params.originalName,
    mantleOrTitle: params.mantleOrTitle,
    aliases: params.aliases,
    versionLabel: params.versionLabel,
  });

  if (queries.length === 0) return [];

  const showHints = inferTvShowQueries({
    characterNameEn: params.characterNameEn,
    characterNameZh: params.characterNameZh,
    mantleOrTitle: params.mantleOrTitle,
    aliases: params.aliases,
    franchise: params.franchise,
    universe: params.universe,
    versionLabel: params.versionLabel,
    appearances: params.appearances,
  });

  // Query verified, non-Cloudflare-blocked character portrait sources in parallel
  const [tvHits, heroHits, aniHits] = await Promise.all([
    searchTvMazePortraits({queries, performers: params.performers, showHints}).catch(() => []),
    searchSuperheroPortraits(queries).catch(() => []),
    searchAniListPortraits(queries).catch(() => []),
  ]);

  // Prioritize live-action TV character portraits (e.g. MCU Daredevil / Bullseye) -> Superhero portraits -> AniList
  for (const item of tvHits) addCandidate(item);
  for (const item of heroHits) addCandidate(item);
  for (const item of aniHits) addCandidate(item);

  // Wikipedia / Wikimedia enrichment (character page or credited performer portrait)
  if (candidates.length < 3) {
    const wikiTasks: Array<Promise<PortraitLookupCandidate[]>> = [
      searchWikipediaPageImages(`${queries[0]} ${params.franchise || 'character'}`.trim(), 'en'),
    ];
    if (params.performers && params.performers[0]) {
      wikiTasks.push(searchWikipediaPageImages(params.performers[0], 'en'));
    }
    if (params.characterNameZh) {
      wikiTasks.push(searchWikipediaPageImages(params.characterNameZh, 'zh'));
    }
    const wikiBatches = await Promise.all(wikiTasks);
    for (const batch of wikiBatches) {
      for (const item of batch) {
        addCandidate(item);
        if (candidates.length >= 6) break;
      }
      if (candidates.length >= 6) break;
    }
  }

  return candidates.slice(0, 6);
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

  // Allowlisted same-origin image proxy for Fandom & Wikimedia portraits (bypasses CDN hotlink/CORP issues safely)
  app.get('/api/image-proxy', async (req, res) => {
    try {
      const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
      if (!rawUrl || !isAllowedProxyImageUrl(rawUrl)) {
        return res.status(400).json({error: '无效或未授权的图片来源地址。'});
      }

      const normalized = optimizeFandomImageUrl(rawUrl, 800) || rawUrl;
      const fetched = await fetchAllowlistedImage(normalized);
      if (!fetched) {
        return res.status(502).json({error: '无法从受信任图库加载该人物肖像。'});
      }

      res.setHeader('Content-Type', fetched.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'");
      return res.send(fetched.buffer);
    } catch (error) {
      console.error('[Image Proxy Error]', error);
      return res.status(502).json({error: '代理加载人物肖像失败。'});
    }
  });

  // Auto-lookup character portrait candidates from allowlisted Fandom & Wikipedia sources
  app.post('/api/portrait/lookup', async (req, res) => {
    try {
      const characterNameEn =
        typeof req.body?.characterNameEn === 'string' ? req.body.characterNameEn.trim().slice(0, 160) : '';
      const characterNameZh =
        typeof req.body?.characterNameZh === 'string' ? req.body.characterNameZh.trim().slice(0, 160) : '';
      const originalName =
        typeof req.body?.originalName === 'string' ? req.body.originalName.trim().slice(0, 160) : '';
      const mantleOrTitle =
        typeof req.body?.mantleOrTitle === 'string' ? req.body.mantleOrTitle.trim().slice(0, 160) : '';
      const versionLabel =
        typeof req.body?.versionLabel === 'string' ? req.body.versionLabel.trim().slice(0, 160) : '';
      const franchise =
        typeof req.body?.franchise === 'string' ? req.body.franchise.trim().slice(0, 160) : '';
      const universe =
        typeof req.body?.universe === 'string' ? req.body.universe.trim().slice(0, 160) : '';
      const aliases = Array.isArray(req.body?.aliases)
        ? req.body.aliases.filter((a: unknown): a is string => typeof a === 'string').slice(0, 8)
        : [];
      const performers = Array.isArray(req.body?.performers)
        ? req.body.performers.filter((p: unknown): p is string => typeof p === 'string').slice(0, 5)
        : [];
      const appearances = Array.isArray(req.body?.appearances)
        ? req.body.appearances.filter((a: unknown): a is string => typeof a === 'string').slice(0, 6)
        : [];
      const sourceUrls = Array.isArray(req.body?.sourceUrls)
        ? req.body.sourceUrls.filter((u: unknown): u is string => typeof u === 'string').slice(0, 8)
        : [];

      if (!characterNameEn && !characterNameZh && !originalName && !mantleOrTitle && sourceUrls.length === 0) {
        return res.status(400).json({error: '请提供人物名称或参考链接以匹配肖像。'});
      }

      const candidates = await lookupPortraitCandidates({
        characterNameEn,
        characterNameZh,
        originalName,
        mantleOrTitle,
        aliases,
        performers,
        appearances,
        versionLabel,
        franchise,
        universe,
        sourceUrls,
      });

      return res.json({candidates});
    } catch (error) {
      console.error('[Portrait Lookup Error]', error);
      return res.status(502).json({error: '自动匹配人物肖像时发生网络异常，请稍后重试或本地上传。'});
    }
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

      const {response, modelUsed, groundingMode, sources, searchQueries} = await generateGroundedWithFallback(
        ai,
        prompt,
        'You are a meticulous archival researcher for a fictional character encyclopedia. Always verify facts from grounded references, never fabricate versions or citations, and return strictly valid JSON.',
        query,
        workHint,
      );

      const rawText = response.text ?? '';
      const parsed = extractJsonObject(rawText);

      return res.json({
        ...parsed,
        modelUsed,
        groundingMode,
        searchGrounded: sources.length > 0 || searchQueries.length > 0,
        searchQueries,
        groundingSources: sources,
      });
    } catch (error) {
      const formatted = formatGeminiError(error, 'AI 联网检索失败');
      if (formatted.status === 429) {
        console.warn('[AI Research Disambiguate] Gemini API quota limit reached (429).');
      } else {
        console.error('[AI Research Disambiguate Error]', error);
      }
      const fallbackReferences =
        error && typeof error === 'object' && 'fallbackReferences' in error
          ? ((error as {fallbackReferences?: GroundedSourceItem[]}).fallbackReferences ?? [])
          : [];
      return res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
        fallbackReferences,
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

      const {response, modelUsed, groundingMode, sources, searchQueries} = await generateGroundedWithFallback(
        ai,
        prompt,
        'You are a senior archival encyclopedist. Synthesize verified facts in your own editorial prose using grounded references. Never copy wiki articles verbatim. Never invent facts, quotes, or URLs. Leave missing sections empty with status "missing". Return strictly valid JSON.',
        characterName,
        `${versionLabel} ${franchiseHint}`.trim(),
      );

      const rawText = response.text ?? '';
      const parsed = extractJsonObject(rawText);

      // Automatically resolve a verified character portrait from reliable character databases
      try {
        const aliasNames = Array.isArray(parsed.aliases)
          ? (parsed.aliases as Array<{name?: unknown}>)
              .map((a) => (typeof a?.name === 'string' ? a.name : ''))
              .filter(Boolean)
          : [];
        const performerNames = Array.isArray(parsed.performers)
          ? (parsed.performers as Array<{name?: unknown}>)
              .map((p) => (typeof p?.name === 'string' ? p.name : ''))
              .filter(Boolean)
          : [];
        const appearanceTitles = Array.isArray(parsed.appearancesList)
          ? (parsed.appearancesList as Array<{workTitleEn?: unknown}>)
              .map((a) => (typeof a?.workTitleEn === 'string' ? a.workTitleEn : ''))
              .filter(Boolean)
          : [];
        const candidates = await lookupPortraitCandidates({
          characterNameEn: typeof parsed.canonicalNameEn === 'string' ? parsed.canonicalNameEn : characterName,
          characterNameZh: typeof parsed.canonicalNameZh === 'string' ? parsed.canonicalNameZh : '',
          originalName: typeof parsed.originalName === 'string' ? parsed.originalName : '',
          mantleOrTitle: typeof parsed.mantleOrTitle === 'string' ? parsed.mantleOrTitle : '',
          aliases: aliasNames,
          performers: performerNames,
          appearances: appearanceTitles,
          versionLabel: typeof parsed.versionLabel === 'string' ? parsed.versionLabel : versionLabel,
          franchise:
            (parsed.franchise && typeof parsed.franchise === 'object' && 'nameEn' in parsed.franchise
              ? String((parsed.franchise as {nameEn?: unknown}).nameEn || '')
              : '') || franchiseHint,
          universe:
            (parsed.universe && typeof parsed.universe === 'object' && 'nameEn' in parsed.universe
              ? String((parsed.universe as {nameEn?: unknown}).nameEn || '')
              : '') || universeHint,
          sourceUrls: sources.map((s) => s.url),
        });
        if (candidates[0]) {
          parsed.portraitUrl = candidates[0].proxyUrl;
          parsed.portraitCaption = candidates[0].caption;
        }
      } catch {
        // Portrait auto-lookup is best-effort; never fail research if image lookup times out
      }

      return res.json({
        draft: parsed,
        modelUsed,
        groundingMode,
        searchGrounded: sources.length > 0 || searchQueries.length > 0,
        searchQueries,
        groundingSources: sources,
        researchedAt: new Date().toISOString(),
      });
    } catch (error) {
      const formatted = formatGeminiError(error, 'AI 人物研究请求失败');
      if (formatted.status === 429) {
        console.warn('[AI Research Character] Gemini API quota limit reached (429).');
      } else {
        console.error('[AI Research Character Error]', error);
      }
      const fallbackReferences =
        error && typeof error === 'object' && 'fallbackReferences' in error
          ? ((error as {fallbackReferences?: GroundedSourceItem[]}).fallbackReferences ?? [])
          : [];
      return res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
        fallbackReferences,
      });
    }
  });

  // Fandom MediaWiki API: Search articles on any validated *.fandom.com wiki
  app.post('/api/fandom/search', async (req, res) => {
    try {
      const rawWiki = typeof req.body?.wiki === 'string' ? req.body.wiki : '';
      const rawLang = typeof req.body?.lang === 'string' ? req.body.lang : '';
      const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 160) : '';

      const wiki = normalizeFandomSubdomain(rawWiki);
      if (!wiki) {
        return res.status(400).json({
          error: '请输入有效的 Fandom 子站点名（例如：marvelcinematicuniverse、dune、starwars、onepiece）。',
        });
      }
      if (!query) {
        return res.status(400).json({error: '请输入要在该 Fandom Wiki 中检索的人物或词条名称。'});
      }

      const lang = normalizeFandomLang(rawLang);
      const apiBase = buildFandomApiBase(wiki, lang);
      const searchParams = new URLSearchParams({
        action: 'query',
        list: 'search',
        srsearch: query,
        srlimit: '10',
        srprop: 'snippet|size|wordcount|timestamp',
        format: 'json',
      });

      const searchResp = await fetch(`${apiBase}?${searchParams.toString()}`, {
        headers: {'User-Agent': 'Mozilla/5.0 (compatible; CharacterArchive/1.0)'},
        signal: AbortSignal.timeout(10000),
      });
      if (!searchResp.ok) {
        return res.status(searchResp.status === 404 ? 404 : 502).json({
          error: `无法访问 ${wiki}.fandom.com（HTTP ${searchResp.status}），请确认该 Fandom 站点子域名或语言分支是否存在。`,
        });
      }

      const searchJson = (await searchResp.json()) as {
        query?: {
          search?: Array<{
            pageid: number;
            title: string;
            snippet?: string;
            wordcount?: number;
            timestamp?: string;
          }>;
        };
      };
      const hits = searchJson.query?.search ?? [];

      // Enrich search results with canonical URLs (omit Cloudflare-challenged Fandom CDN thumbnails to avoid broken images)
      const thumbMap = new Map<number, {fullurl: string}>();
      if (hits.length > 0) {
        const pageIds = hits.map((h) => String(h.pageid)).join('|');
        const infoParams = new URLSearchParams({
          action: 'query',
          pageids: pageIds,
          prop: 'info',
          inprop: 'url',
          format: 'json',
        });
        const infoResp = await fetch(`${apiBase}?${infoParams.toString()}`, {
          headers: {'User-Agent': 'Mozilla/5.0 (compatible; CharacterArchive/1.0)'},
          signal: AbortSignal.timeout(8000),
        }).catch(() => null);

        if (infoResp && infoResp.ok) {
          const infoJson = (await infoResp.json()) as {
            query?: {
              pages?: Record<string, {pageid?: number; fullurl?: string}>;
            };
          };
          for (const page of Object.values(infoJson.query?.pages ?? {})) {
            if (!page.pageid) continue;
            thumbMap.set(page.pageid, {
              fullurl: page.fullurl || '',
            });
          }
        }
      }

      const results = hits.map((hit) => {
        const extra = thumbMap.get(hit.pageid);
        return {
          pageid: hit.pageid,
          title: hit.title,
          snippet: htmlFragmentToPlainText(hit.snippet || '').slice(0, 260),
          wordcount: hit.wordcount || 0,
          timestamp: hit.timestamp || '',
          url: extra?.fullurl || buildFandomPageUrl(wiki, hit.title, lang),
          thumbnailUrl: '',
        };
      });

      return res.json({
        wiki,
        lang,
        query,
        results,
      });
    } catch (error) {
      console.error('[Fandom Search Error]', error);
      return res.status(502).json({
        error: '连接 Fandom MediaWiki API 超时或失败，请检查子域名拼写后重试。',
      });
    }
  });

  // Fandom MediaWiki API: Fetch & structure full character article + infobox + portrait
  app.post('/api/fandom/fetch', async (req, res) => {
    try {
      const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
      const translateWithAi = Boolean(req.body?.translateWithAi);

      let wiki = '';
      let lang = '';
      let title = '';

      if (rawUrl) {
        const parsed = parseFandomUrl(rawUrl);
        if (!parsed) {
          return res.status(400).json({
            error: '请输入有效的 Fandom 词条链接（例如：https://dune.fandom.com/wiki/Paul_Atreides 或 https://marvelcinematicuniverse.fandom.com/wiki/Spider-Man）。',
          });
        }
        wiki = parsed.wiki;
        lang = parsed.lang;
        title = parsed.title;
      } else {
        const validWiki = normalizeFandomSubdomain(typeof req.body?.wiki === 'string' ? req.body.wiki : '');
        const rawTitle = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 200) : '';
        if (!validWiki || !rawTitle) {
          return res.status(400).json({error: '请提供 Fandom 站点子域名与词条标题，或直接粘贴完整的 Fandom 页面链接。'});
        }
        wiki = validWiki;
        lang = normalizeFandomLang(typeof req.body?.lang === 'string' ? req.body.lang : '');
        title = rawTitle;
      }

      const apiBase = buildFandomApiBase(wiki, lang);
      const headers = {'User-Agent': 'Mozilla/5.0 (compatible; CharacterArchive/1.0)'};

      const parseParams = new URLSearchParams({
        action: 'parse',
        page: title,
        redirects: '1',
        prop: 'text|sections|categories|displaytitle',
        format: 'json',
      });
      const metaParams = new URLSearchParams({
        action: 'query',
        titles: title,
        redirects: '1',
        prop: 'pageimages|info',
        pithumbsize: '900',
        inprop: 'url',
        meta: 'siteinfo',
        siprop: 'general',
        format: 'json',
      });

      const [parseResp, metaResp] = await Promise.all([
        fetch(`${apiBase}?${parseParams.toString()}`, {headers, signal: AbortSignal.timeout(14000)}),
        fetch(`${apiBase}?${metaParams.toString()}`, {headers, signal: AbortSignal.timeout(10000)}),
      ]);

      if (!parseResp.ok) {
        return res.status(parseResp.status === 404 ? 404 : 502).json({
          error: `无法抓取 ${wiki}.fandom.com 页面（HTTP ${parseResp.status}）。`,
        });
      }

      const parseJson = (await parseResp.json()) as {
        error?: {code?: string; info?: string};
        parse?: {
          title?: string;
          pageid?: number;
          text?: {'*'?: string};
          sections?: Array<{line: string; level: string}>;
          categories?: Array<{'*'?: string}>;
        };
      };

      if (parseJson.error || !parseJson.parse?.text?.['*']) {
        return res.status(404).json({
          error: `在 ${wiki}.fandom.com 上未找到词条「${title}」（${parseJson.error?.info || 'missing page'}），可先使用关键词检索确认准确词条名。`,
        });
      }

      let pageImageUrl = '';
      let canonicalUrl = buildFandomPageUrl(wiki, parseJson.parse.title || title, lang);
      let siteName = `${wiki} Wiki`;

      if (metaResp.ok) {
        const metaJson = (await metaResp.json()) as {
          query?: {
            general?: {sitename?: string};
            pages?: Record<string, {fullurl?: string; thumbnail?: {source?: string}}>;
          };
        };
        if (metaJson.query?.general?.sitename) {
          siteName = metaJson.query.general.sitename;
        }
        const firstPage = Object.values(metaJson.query?.pages ?? {})[0];
        if (firstPage?.thumbnail?.source) {
          pageImageUrl = firstPage.thumbnail.source;
        }
        if (firstPage?.fullurl && firstPage.fullurl.startsWith(`https://${wiki}.fandom.com/`)) {
          canonicalUrl = firstPage.fullurl;
        }
      }

      const resolvedTitle = parseJson.parse.title || title;
      let draft = mapFandomArticleToDraft({
        wiki,
        lang,
        pageTitle: resolvedTitle,
        pageUrl: canonicalUrl,
        siteName,
        html: parseJson.parse.text['*'],
        pageImageUrl,
        categories: (parseJson.parse.categories ?? []).map((c) => c['*'] || '').filter(Boolean),
        sectionsMeta: parseJson.parse.sections ?? [],
      });

      let translatedWithAi = false;
      let translationNote = '';

      if (translateWithAi) {
        const ai = getGeminiClient();
        let geminiSuccess = false;
        if (ai) {
          try {
            const compactInput = {
              canonicalNameEn: draft.canonicalNameEn,
              versionLabel: draft.versionLabel,
              franchise: draft.franchise,
              universe: draft.universe,
              infoboxFields: (draft.infoboxFields || []).slice(0, 18),
              sections: Object.fromEntries(
                Object.entries(draft.sections).map(([k, v]) => [k, cleanFandomCitationTags(v?.content || '').slice(0, 3200)]),
              ),
            };
            const translatePrompt = `请将以下从 Fandom 实时抓取的虚构人物完整资料忠实编译整理为简体中文博物馆级百科档案（保留关键英文专有名词、原作片名与术语），严格忠于输入事实，切勿编造输入中不存在的内容。输出严格 JSON：
{
  "canonicalNameZh": "中文规范名",
  "versionLabel": "中文或中英双语版本名",
  "franchiseNameZh": "系列中文名",
  "universeNameZh": "宇宙中文名",
  "sections": {
    "overview": "中文内容",
    "identity": "中文内容",
    "appearance": "中文内容",
    "personality": "中文内容",
    "biography": "中文内容",
    "powers": "中文内容",
    "equipment": "中文内容",
    "relationships": "中文内容",
    "timeline": "中文内容",
    "appearances": "中文内容",
    "quotes": "中文内容",
    "behindTheScenes": "中文内容",
    "trivia": "中文内容"
  }
}

Fandom 原始抓取数据：
${JSON.stringify(compactInput)}`;

            let translatedText = '';
            for (const model of ['gemini-4-hydrogen', 'gemini-3.5-flash-lite']) {
              try {
                const config =
                  model === 'gemini-4-hydrogen'
                    ? {
                        responseMimeType: 'application/json',
                        thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
                        systemInstruction:
                          'You are an expert bilingual encyclopedist translating verified Fandom wiki records into crisp Simplified Chinese while keeping key English proper nouns intact. Never invent facts. Return valid JSON only.',
                      }
                    : {
                        responseMimeType: 'application/json',
                        systemInstruction:
                          'You are an expert bilingual encyclopedist translating verified Fandom wiki records into crisp Simplified Chinese while keeping key English proper nouns intact. Never invent facts. Return valid JSON only.',
                      };
                const resp = await withTimeout(
                  ai.models.generateContent({
                    model,
                    contents: translatePrompt,
                    config,
                  }),
                  24000,
                  `${model} fandom translation`,
                );
                translatedText = resp.text ?? '';
                if (translatedText) break;
              } catch (err) {
                if (isRetryableGeminiError(err)) continue;
                throw err;
              }
            }

            if (translatedText) {
              const tJson = extractJsonObject(translatedText) as {
                canonicalNameZh?: string;
                versionLabel?: string;
                franchiseNameZh?: string;
                universeNameZh?: string;
                sections?: Record<string, string>;
              };
              const mergedSections = {...draft.sections};
              if (tJson.sections && typeof tJson.sections === 'object') {
                for (const [secKey, translatedContent] of Object.entries(tJson.sections)) {
                  const key = secKey as keyof typeof mergedSections;
                  if (typeof translatedContent === 'string' && translatedContent.trim() && mergedSections[key]) {
                    mergedSections[key] = {
                      ...mergedSections[key]!,
                      content: translatedContent.trim().slice(0, 11800),
                      status: 'partial',
                      evidenceLevel: 'community',
                      verificationNote: `抓取自 Fandom (${wiki}.fandom.com) · 已由 AI 编译为中文`,
                    };
                  }
                }
              }
              draft = {
                ...draft,
                canonicalNameZh:
                  typeof tJson.canonicalNameZh === 'string' && tJson.canonicalNameZh.trim()
                    ? tJson.canonicalNameZh.trim()
                    : draft.canonicalNameZh,
                versionLabel:
                  typeof tJson.versionLabel === 'string' && tJson.versionLabel.trim()
                    ? tJson.versionLabel.trim()
                    : draft.versionLabel,
                franchise: {
                  ...draft.franchise,
                  nameZh:
                    typeof tJson.franchiseNameZh === 'string' && tJson.franchiseNameZh.trim()
                      ? tJson.franchiseNameZh.trim()
                      : draft.franchise.nameZh,
                },
                universe: {
                  ...draft.universe,
                  nameZh:
                    typeof tJson.universeNameZh === 'string' && tJson.universeNameZh.trim()
                      ? tJson.universeNameZh.trim()
                      : draft.universe.nameZh,
                },
                sections: mergedSections,
              };
              translatedWithAi = true;
              geminiSuccess = true;
            }
          } catch {
            geminiSuccess = false;
          }
        }

        if (!geminiSuccess) {
          try {
            const mergedSections = {...draft.sections};
            let machineCount = 0;
            for (const [secKey, secVal] of Object.entries(mergedSections)) {
              if (!secVal?.content?.trim() || secKey === 'sources') continue;
              const cleaned = cleanFandomCitationTags(secVal.content).slice(0, 5000);
              const translated = await translateTextWithMachineFallback(cleaned);
              if (translated) {
                const key = secKey as keyof typeof mergedSections;
                mergedSections[key] = {
                  ...secVal,
                  content: translated.slice(0, 11800),
                  status: 'partial',
                  evidenceLevel: 'community',
                  verificationNote: `抓取自 Fandom (${wiki}.fandom.com) · 已通过快速翻译转为中文`,
                };
                machineCount += 1;
              }
            }
            if (machineCount > 0) {
              draft = {...draft, sections: mergedSections};
              translatedWithAi = true;
              translationNote = 'AI 精译暂时受配额限制，已自动使用快速翻译引擎将抓取内容转为简体中文。';
            } else {
              translationNote = '未能自动翻译，已为您保留完整 Fandom 原始抓取内容，入库后也可随时逐卷翻译。';
            }
          } catch {
            translationNote = '自动中文翻译暂不可用，已自动保留完整的 Fandom 原始抓取内容。';
          }
        }
      }

      const infoboxPerformers = (draft.infoboxFields || [])
        .filter((f) => /portray|actor|actress|voice|cast|perform/i.test(f.label))
        .flatMap((f) => f.value.split(/[\/,;•]/))
        .map((s) => s.replace(/\([^)]*\)/g, '').trim())
        .filter((s) => s.length >= 3);
      const infoboxAppearances = (draft.infoboxFields || [])
        .filter((f) => /tv|series|show|film|movie|appear|game|anime/i.test(f.label))
        .flatMap((f) => f.value.split(/[\/,;•]/))
        .map((s) => s.replace(/\([^)]*\)/g, '').trim())
        .filter((s) => s.length >= 2);

      // Fandom's image CDN (static.wikia.nocookie.net) enforces Cloudflare challenge + CORP same-origin.
      // Resolve a reliable, verified character portrait via TVMaze / SuperHero Archive / AniList / Wikimedia instead.
      const resolvedPortraits = await lookupPortraitCandidates({
        characterNameEn: draft.canonicalNameEn || resolvedTitle,
        characterNameZh: draft.canonicalNameZh,
        originalName: draft.originalName,
        mantleOrTitle: draft.mantleOrTitle || resolvedTitle,
        aliases: (draft.aliases || []).map((a) => a.name).filter(Boolean),
        performers: [
          ...(draft.performers || []).map((p) => p.name).filter(Boolean),
          ...infoboxPerformers,
        ],
        appearances: [
          ...(draft.appearancesList || []).map((a) => a.workTitleEn).filter(Boolean),
          ...infoboxAppearances,
        ],
        versionLabel: draft.versionLabel,
        franchise: draft.franchise?.nameEn || draft.franchise?.nameZh || wiki,
        universe: draft.universe?.nameEn || draft.universe?.nameZh || '',
        sourceUrls: [canonicalUrl],
      }).catch(() => []);

      if (resolvedPortraits[0]) {
        draft = {
          ...draft,
          portraitUrl: resolvedPortraits[0].proxyUrl,
          portraitCaption: resolvedPortraits[0].caption,
        };
      } else {
        draft = {
          ...draft,
          portraitUrl: '',
        };
      }

      const groundingSources: GroundedSourceItem[] = [
        {
          title: `${siteName} — ${resolvedTitle} (Fandom CC-BY-SA)`,
          url: canonicalUrl,
          sourceType: 'wiki_community',
          credibility: 'community',
        },
      ];

      return res.json({
        draft,
        groundingSources,
        searchQueries: [`${wiki}.fandom.com:${resolvedTitle}`],
        searchGrounded: true,
        fandomMeta: {
          wiki,
          lang,
          siteName,
          pageTitle: resolvedTitle,
          pageUrl: canonicalUrl,
          infoboxCount: draft.infoboxFields?.length || 0,
          sectionCount: Object.values(draft.sections).filter((s) => s && s.content.trim().length > 0).length,
          translatedWithAi,
          translationNote,
        },
      });
    } catch (error) {
      console.error('[Fandom Fetch Error]', error);
      return res.status(502).json({
        error: '抓取 Fandom 页面失败或超时，请稍后重试或确认页面链接有效。',
      });
    }
  });

  // Translate a single section or text passage into Simplified Chinese
  app.post('/api/translate/section', async (req, res) => {
    try {
      const rawText = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 12000) : '';
      if (!rawText) {
        return res.status(400).json({error: '缺少需要翻译的正文内容。'});
      }

      const engineRaw = req.body?.engine;
      const engine: 'auto' | 'ai' | 'fast' =
        engineRaw === 'ai' || engineRaw === 'fast' ? engineRaw : 'auto';
      const characterName =
        typeof req.body?.characterName === 'string' ? req.body.characterName.trim().slice(0, 160) : '';
      const sectionLabel =
        typeof req.body?.sectionLabel === 'string' ? req.body.sectionLabel.trim().slice(0, 120) : '';
      const franchise =
        typeof req.body?.franchise === 'string' ? req.body.franchise.trim().slice(0, 160) : '';
      const cleanCitations = req.body?.cleanCitations !== false;

      const result = await translateTextSmart(rawText, {
        context: {characterName, sectionLabel, franchise},
        engine,
        cleanCitations,
      });

      return res.json(result);
    } catch (error) {
      const formatted = formatGeminiError(error, '章节翻译失败');
      console.error('[Translate Section Error]', error);
      return res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
      });
    }
  });

  // Translate multiple sections of a character profile (or draft) into Simplified Chinese
  app.post('/api/translate/profile', async (req, res) => {
    try {
      const incomingSections = req.body?.sections;
      if (!incomingSections || typeof incomingSections !== 'object') {
        return res.status(400).json({error: '缺少需要翻译的人物档案章节数据。'});
      }

      const entries = Object.entries(incomingSections as Record<string, unknown>)
        .filter(([, val]) => typeof val === 'string' && val.trim().length > 0)
        .slice(0, 16) as Array<[string, string]>;

      if (entries.length === 0) {
        return res.status(400).json({error: '未检测到需要翻译的非空章节内容。'});
      }

      const engineRaw = req.body?.engine;
      const engine: 'auto' | 'ai' | 'fast' =
        engineRaw === 'ai' || engineRaw === 'fast' ? engineRaw : 'auto';
      const characterName =
        typeof req.body?.characterName === 'string' ? req.body.characterName.trim().slice(0, 160) : '';
      const franchise =
        typeof req.body?.franchise === 'string' ? req.body.franchise.trim().slice(0, 160) : '';

      const translatedSections: Record<string, string> = {};
      let usedGemini = false;
      let usedMachine = false;
      let modelUsed: string | undefined;
      let notice = '';

      for (const [secKey, content] of entries) {
        const resItem = await translateTextSmart(content.slice(0, 11800), {
          context: {characterName, sectionLabel: secKey, franchise},
          engine,
          cleanCitations: true,
        });
        translatedSections[secKey] = resItem.translatedText.slice(0, 11800);
        if (resItem.engineUsed === 'gemini') {
          usedGemini = true;
          modelUsed = resItem.modelUsed || modelUsed;
        } else {
          usedMachine = true;
          if (!notice && resItem.notice) notice = resItem.notice;
        }
      }

      return res.json({
        sections: translatedSections,
        translatedCount: Object.keys(translatedSections).length,
        engineUsed: usedGemini && !usedMachine ? 'gemini' : usedMachine && !usedGemini ? 'machine' : 'mixed',
        modelUsed,
        notice,
      });
    } catch (error) {
      const formatted = formatGeminiError(error, '整份档案翻译失败');
      console.error('[Translate Profile Error]', error);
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
    // In Vite 8 middleware mode with HMR/WS disabled, /@vite/client still attempts
    // to connect a WebSocket to port 24678 and throws an unhandled rejection behind
    // reverse proxies. Serve a lightweight ESM shim implementing Vite's client exports
    // (updateStyle, removeStyle, createHotContext, injectQuery, ErrorOverlay) with no WS.
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (typeof document === 'undefined' || linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (typeof document === 'undefined') return;
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll(\`link[rel="stylesheet"][data-vite-dev-id="\${CSS.escape(id)}"]\`).forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return \`\${pathname}?\${queryToInject}\${search ? '&' + search.slice(1) : ''}\${hash || ''}\`;
}
export class ErrorOverlay extends (typeof HTMLElement !== 'undefined' ? HTMLElement : Object) {}
`);
    });

    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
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
