import React, {useEffect, useState} from 'react';
import {
  AlertTriangle,
  Check,
  ExternalLink,
  Globe,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  type ActiveRoute,
  type ArchiveDataset,
  type GroundedSourceDraft,
  type ResearchCandidate,
  type ResearchDraftPayload,
  SECTION_DEFINITIONS,
  type SectionKey,
} from '../types/archive';
import {isSafeHttpOrAssetUrl} from '../utils/archiveEngine';

interface AIResearchStudioProps {
  dataset: ArchiveDataset;
  presetVersionId?: string;
  presetQuery?: string;
  onNavigate: (route: ActiveRoute) => void;
  onCommitResearch: (payload: {
    targetVersionId?: string;
    draft: ResearchDraftPayload;
    sources: GroundedSourceDraft[];
    selectedSections: SectionKey[];
  }) => Promise<string>;
}

const EVIDENCE_TEXT: Record<string, string> = {
  official: '官方设定',
  primary_work: '原作呈现',
  community: '社区参考',
  interpretation: '分析解读',
};

const STATUS_TEXT: Record<string, string> = {
  verified: '已核实',
  partial: '部分整理',
  unverified: '待核实',
  missing: '待补充',
};

export const AIResearchStudio: React.FC<AIResearchStudioProps> = ({
  dataset,
  presetVersionId,
  presetQuery,
  onNavigate,
  onCommitResearch,
}) => {
  const targetVersion = presetVersionId
    ? dataset.characterVersions.find((v) => v.id === presetVersionId)
    : undefined;

  const [healthChecked, setHealthChecked] = useState(false);
  const [geminiAvailable, setGeminiAvailable] = useState(true);

  const [query, setQuery] = useState(
    presetQuery || (targetVersion ? `${targetVersion.displayNameEn || targetVersion.displayNameZh}` : ''),
  );
  const [workHint, setWorkHint] = useState(targetVersion?.versionLabel || '');
  const [customVersionLabel, setCustomVersionLabel] = useState(targetVersion?.versionLabel || '');

  const [step, setStep] = useState<'input' | 'disambiguate' | 'review'>('input');
  const [loadingStage, setLoadingStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [candidates, setCandidates] = useState<ResearchCandidate[]>([]);
  const [disambigNote, setDisambigNote] = useState('');
  const [selectedCandidate, setSelectedCandidate] = useState<ResearchCandidate | null>(null);

  const [draft, setDraft] = useState<ResearchDraftPayload | null>(null);
  const [groundedSources, setGroundedSources] = useState<GroundedSourceDraft[]>([]);
  const [searchQueries, setSearchQueries] = useState<string[]>([]);
  const [searchGrounded, setSearchGrounded] = useState(false);
  const [selectedSections, setSelectedSections] = useState<SectionKey[]>(
    SECTION_DEFINITIONS.map((d) => d.key),
  );
  const [committing, setCommitting] = useState(false);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((data) => {
        setGeminiAvailable(Boolean(data?.geminiConfigured));
        setHealthChecked(true);
      })
      .catch(() => {
        setGeminiAvailable(false);
        setHealthChecked(true);
      });
  }, []);

  const handleDisambiguate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!query.trim()) {
      setError('请输入要研究的虚构人物名称（例如：Peter Parker / Batman / Geralt of Rivia）。');
      return;
    }

    setLoadingStage('正在联网识别人物身份与平行宇宙版本…');
    try {
      const resp = await fetch('/api/research/disambiguate', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          query: query.trim(),
          workHint: workHint.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data?.error || '人物版本识别失败。');
        return;
      }

      const list = Array.isArray(data.candidates) ? (data.candidates as ResearchCandidate[]) : [];
      setCandidates(list);
      setDisambigNote(typeof data.note === 'string' ? data.note : '');
      setSearchQueries(Array.isArray(data.searchQueries) ? data.searchQueries : []);
      setStep('disambiguate');
    } catch {
      setError('无法连接服务端 AI 研究接口，请检查网络或服务运行状态。');
    } finally {
      setLoadingStage(null);
    }
  };

  const handleRunDeepResearch = async (
    characterName: string,
    versionLabel: string,
    franchiseHint = '',
    universeHint = '',
  ) => {
    setError(null);
    if (!characterName.trim() || !versionLabel.trim()) {
      setError('请明确指定人物名称与具体版本后再启动联网研究。');
      return;
    }

    setLoadingStage(`正在通过 Google Search 联网检索「${characterName} · ${versionLabel}」官方与多源资料…`);
    try {
      const resp = await fetch('/api/research/character', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          characterName: characterName.trim(),
          versionLabel: versionLabel.trim(),
          franchiseHint,
          universeHint,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data?.error || 'AI 人物研究请求失败。');
        return;
      }

      const nextDraft = data.draft as ResearchDraftPayload;
      setDraft(nextDraft);
      setGroundedSources(Array.isArray(data.groundingSources) ? data.groundingSources : []);
      setSearchQueries(Array.isArray(data.searchQueries) ? data.searchQueries : []);
      setSearchGrounded(Boolean(data.searchGrounded));

      // Default selection: skip manually edited sections on targetVersion so human edits are never overwritten
      const manualSet = new Set(targetVersion?.manuallyEditedSections || []);
      setSelectedSections(SECTION_DEFINITIONS.map((d) => d.key).filter((k) => !manualSet.has(k)));
      setStep('review');
    } catch {
      setError('联网研究接口响应失败，未写入任何伪造数据。');
    } finally {
      setLoadingStage(null);
    }
  };

  const handleConfirmSave = async () => {
    if (!draft) return;
    setCommitting(true);
    setError(null);
    try {
      const savedVersionId = await onCommitResearch({
        targetVersionId: targetVersion?.id,
        draft,
        sources: groundedSources,
        selectedSections,
      });
      onNavigate({page: 'profile', versionId: savedVersionId});
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存研究结果到数据库失败。');
    } finally {
      setCommitting(false);
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-8 py-10 sm:py-14 space-y-10">
      <header className="border-b border-[#f4f1ea]/10 pb-6 space-y-3">
        <p className="font-mono text-xs tracking-widest text-[#c8a96e]">AI ARCHIVAL RESEARCH STUDIO</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold">AI 人物研究与多源考据</h1>
        <p className="text-sm text-[#d6cfc2] max-w-3xl leading-relaxed">
          仅在您主动触发时调用服务端 Gemini 联网检索能力（Google Search Grounding）。研究前先区分人物身份与平行宇宙版本，所有结果先进入「待审核预览」，经您核对来源与手动修订保护后才会写入档案馆。
        </p>

        {targetVersion && (
          <p className="text-xs text-[#c8a96e] pt-1">
            当前研究目标：为既有档案「{targetVersion.displayNameZh || targetVersion.displayNameEn} ·{' '}
            {targetVersion.versionLabel}」补充资料（已手动编辑的 {targetVersion.manuallyEditedSections.length}{' '}
            个章节将默认锁定保护）。
          </p>
        )}

        {healthChecked && !geminiAvailable && (
          <div role="alert" className="border border-amber-500/40 bg-amber-950/30 p-4 text-xs text-amber-200 flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-medium">当前服务端未检测到可用的 GEMINI_API_KEY</p>
              <p className="text-amber-200/80">
                为保证考据真实性，系统不会伪造联网搜索结果。请在 AI Studio 的 Settings &gt; Secrets 中配置 GEMINI_API_KEY 后即可立即启用联网研究。
              </p>
            </div>
          </div>
        )}
      </header>

      {/* Stepper Indicator */}
      <div className="grid grid-cols-3 border border-[#f4f1ea]/10 bg-[#141418] text-xs">
        {[
          {id: 'input', num: '01', title: '输入人物与版本提示'},
          {id: 'disambiguate', num: '02', title: '版本消歧与确认'},
          {id: 'review', num: '03', title: '来源审核与入库预览'},
        ].map((item) => {
          const active = step === item.id;
          return (
            <div
              key={item.id}
              className={`px-4 py-3 border-r last:border-r-0 border-[#f4f1ea]/10 flex items-center gap-2 ${
                active ? 'bg-[#1e1d23] text-[#c8a96e] font-medium' : 'text-[#968f84]'
              }`}
            >
              <span className="font-mono">{item.num}</span>
              <span className="truncate">{item.title}</span>
            </div>
          );
        })}
      </div>

      {error && (
        <div role="alert" className="border border-amber-500/40 bg-amber-950/30 px-5 py-4 text-sm text-amber-200">
          {error}
        </div>
      )}

      {loadingStage && (
        <div className="border border-[#c8a96e]/35 bg-[#141418] p-10 text-center space-y-4">
          <Loader2 className="w-7 h-7 text-[#c8a96e] animate-spin mx-auto" />
          <p className="font-serif text-xl text-[#f4f1ea]">{loadingStage}</p>
          <p className="text-xs text-[#968f84]">
            正在综合官方设定、原作资料、主创访谈与社区百科进行交叉核对与编辑整理…
          </p>
        </div>
      )}

      {/* STEP 1: Input Query */}
      {!loadingStage && step === 'input' && (
        <form onSubmit={handleDisambiguate} className="border border-[#f4f1ea]/10 bg-[#141418] p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label htmlFor="ai-char-query" className="block text-xs text-[#d6cfc2] mb-1.5">
                人物姓名 / 称号 *
              </label>
              <input
                id="ai-char-query"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="例如：Spider-Man / Batman / Geralt of Rivia / 阿童木"
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-4 py-3 text-sm text-[#f4f1ea]"
              />
            </div>

            <div>
              <label htmlFor="ai-work-hint" className="block text-xs text-[#d6cfc2] mb-1.5">
                所属作品、宇宙或版本提示（可选）
              </label>
              <input
                id="ai-work-hint"
                type="text"
                value={workHint}
                onChange={(e) => setWorkHint(e.target.value)}
                placeholder="例如：MCU / 1965 小说版 / The Witcher 3 游戏版"
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-4 py-3 text-sm text-[#f4f1ea]"
              />
            </div>
          </div>

          <div className="border-t border-[#f4f1ea]/10 pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-xs text-[#968f84] space-y-1">
              <p>· 第一步先识别所有主要平行宇宙与同名不同人物，防止连续性混淆。</p>
              <p>· 不整段抓取或复制 Fandom 文本，所有事实均附来源链接与可信度标注。</p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              {targetVersion && (
                <button
                  type="button"
                  onClick={() =>
                    handleRunDeepResearch(
                      targetVersion.displayNameEn || targetVersion.displayNameZh,
                      targetVersion.versionLabel,
                    )
                  }
                  className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#c8a96e] text-[#c8a96e] text-sm font-medium hover:bg-[#c8a96e] hover:text-[#0e0e10] cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  直接研究当前版本
                </button>
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#c8a96e] text-[#0e0e10] text-sm font-semibold hover:bg-[#dec38e] cursor-pointer"
              >
                <Search className="w-4 h-4" />
                识别人物与版本
              </button>
            </div>
          </div>
        </form>
      )}

      {/* STEP 2: Disambiguation Candidate Picker */}
      {!loadingStage && step === 'disambiguate' && (
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl font-semibold">请选择要深度研究的特定人物版本</h2>
              {disambigNote && <p className="text-xs text-[#d6cfc2] mt-1">{disambigNote}</p>}
            </div>
            <button
              type="button"
              onClick={() => setStep('input')}
              className="text-xs text-[#c8a96e] hover:text-[#dec38e] cursor-pointer"
            >
              ← 重新输入搜索词
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {candidates.map((cand, idx) => {
              const isSelected = selectedCandidate === cand;
              return (
                <button
                  key={`${cand.canonicalNameEn}-${cand.versionLabel}-${idx}`}
                  type="button"
                  onClick={() => setSelectedCandidate(cand)}
                  className={`text-left border p-5 transition-colors space-y-2 cursor-pointer ${
                    isSelected
                      ? 'border-[#c8a96e] bg-[#1b1a20]'
                      : 'border-[#f4f1ea]/10 bg-[#141418] hover:border-[#f4f1ea]/30'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-[#c8a96e]">{cand.primaryMedium}</span>
                    <span className="text-[#968f84]">{cand.universeName}</span>
                  </div>
                  <h3 className="font-serif text-2xl font-semibold text-[#f4f1ea]">
                    {cand.canonicalNameZh || cand.canonicalNameEn}
                  </h3>
                  <p className="text-xs text-[#d6cfc2]">
                    {cand.canonicalNameEn} · <span className="text-[#c8a96e]">{cand.versionLabel}</span>
                  </p>
                  <p className="text-xs text-[#968f84] leading-relaxed">{cand.distinguishingSummary}</p>
                  {cand.firstAppearance && (
                    <p className="text-[11px] text-[#968f84] pt-1">首次登场：{cand.firstAppearance}</p>
                  )}
                </button>
              );
            })}
          </div>

          {/* Or specify custom version label */}
          <div className="border border-[#f4f1ea]/10 bg-[#141418] p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex-1">
              <label htmlFor="custom-version-input" className="block text-xs text-[#968f84] mb-1.5">
                或手动指定精确版本名称（若上方未列出所需版本）
              </label>
              <input
                id="custom-version-input"
                type="text"
                value={customVersionLabel}
                onChange={(e) => {
                  setCustomVersionLabel(e.target.value);
                  setSelectedCandidate(null);
                }}
                placeholder="例如：Earth-616 Main Comics Version"
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 px-3.5 py-2 text-sm text-[#f4f1ea]"
              />
            </div>
            <button
              type="button"
              disabled={!selectedCandidate && !customVersionLabel.trim()}
              onClick={() => {
                if (selectedCandidate) {
                  void handleRunDeepResearch(
                    selectedCandidate.canonicalNameEn || selectedCandidate.canonicalNameZh,
                    selectedCandidate.versionLabel,
                    selectedCandidate.franchiseNameEn || selectedCandidate.franchiseNameZh,
                    selectedCandidate.universeName,
                  );
                } else {
                  void handleRunDeepResearch(query, customVersionLabel);
                }
              }}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#c8a96e] text-[#0e0e10] text-sm font-semibold hover:bg-[#dec38e] disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              开始联网深度研究
            </button>
          </div>
        </section>
      )}

      {/* STEP 3: Pending Review Preview & Confirm Save */}
      {!loadingStage && step === 'review' && draft && (
        <section className="space-y-8">
          <div className="border border-[#c8a96e]/40 bg-[#18171d] p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="font-mono text-xs tracking-widest text-[#c8a96e]">PENDING REVIEW DRAFT · 待审核状态</p>
                <h2 className="font-serif text-3xl font-semibold mt-1">
                  {draft.canonicalNameZh || draft.canonicalNameEn} · {draft.versionLabel}
                </h2>
                <p className="text-xs text-[#d6cfc2] mt-1">
                  {[draft.franchise?.nameZh || draft.franchise?.nameEn, draft.universe?.nameZh || draft.universe?.nameEn, draft.primaryMedium]
                    .filter(Boolean)
                    .join(' / ')}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setStep('disambiguate')}
                  className="px-4 py-2.5 border border-[#f4f1ea]/20 text-xs text-[#f4f1ea] hover:border-[#c8a96e] cursor-pointer"
                >
                  放弃并返回
                </button>
                <button
                  type="button"
                  disabled={committing}
                  onClick={handleConfirmSave}
                  className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#c8a96e] text-[#0e0e10] text-sm font-semibold hover:bg-[#dec38e] disabled:opacity-60 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  {committing ? '正在写入数据库…' : '确认审核并写入档案馆'}
                </button>
              </div>
            </div>

            <div className="border-t border-[#f4f1ea]/10 pt-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <p className="inline-flex items-center gap-1.5 text-[#f4f1ea] font-medium">
                  <Globe className="w-3.5 h-3.5 text-[#c8a96e]" />
                  联网检索状态：{searchGrounded ? '已启用 Google Search 实时核验' : '未返回联网网页分片（请人工重点核实）'}
                </p>
                {draft.researchScopeNote && (
                  <p className="text-[#968f84] leading-relaxed">{draft.researchScopeNote}</p>
                )}
              </div>
              {draft.unverifiedClaims && draft.unverifiedClaims.length > 0 && (
                <div className="space-y-1">
                  <p className="text-amber-300 font-medium">待人工复核事项：</p>
                  <ul className="list-disc list-inside text-[#d6cfc2] space-y-0.5">
                    {draft.unverifiedClaims.slice(0, 4).map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Grounding Sources Preview */}
          <div className="border border-[#f4f1ea]/10 bg-[#141418] p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold">检索来源清单 ({groundedSources.length})</h3>
              {searchQueries.length > 0 && (
                <span className="text-xs text-[#968f84] truncate max-w-md">
                  检索词：{searchQueries.slice(0, 3).join(' · ')}
                </span>
              )}
            </div>
            {groundedSources.length === 0 ? (
              <p className="text-xs text-[#968f84]">本次检索未返回可点击的外部来源 URL，建议保存后手动补充原作或官方引用。</p>
            ) : (
              <ul className="divide-y divide-[#f4f1ea]/10">
                {groundedSources.map((src, i) => (
                  <li key={`${src.url}-${i}`} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                    <div className="min-w-0">
                      <p className="text-[#f4f1ea] truncate">{src.title}</p>
                      <p className="text-[#968f84]">
                        类型：{src.sourceType} · 可信度：{src.credibility}
                      </p>
                    </div>
                    {isSafeHttpOrAssetUrl(src.url) && (
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#c8a96e] hover:text-[#dec38e] shrink-0"
                      >
                        打开来源
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 14 Sections Review & Manual-Edit Protection Toggles */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-2xl font-semibold">14 卷内容预览（勾选要写入的章节）</h3>
              <span className="text-xs text-[#968f84] inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#c8a96e]" />
                已手动修订章节默认取消勾选以防覆盖
              </span>
            </div>

            <div className="space-y-3">
              {SECTION_DEFINITIONS.map((def) => {
                const sec = draft.sections?.[def.key];
                const isChecked = selectedSections.includes(def.key);
                const isManualProtected = targetVersion?.manuallyEditedSections.includes(def.key);

                return (
                  <div key={def.key} className="border border-[#f4f1ea]/10 bg-[#141418] p-5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="flex items-center gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedSections((prev) => Array.from(new Set([...prev, def.key])));
                            } else {
                              setSelectedSections((prev) => prev.filter((k) => k !== def.key));
                            }
                          }}
                          className="accent-[#c8a96e]"
                        />
                        <span className="font-mono text-xs text-[#c8a96e]">{def.number}</span>
                        <span className="font-serif text-lg font-semibold text-[#f4f1ea]">
                          {def.labelEn} · {def.labelZh}
                        </span>
                      </label>

                      <div className="text-xs text-[#968f84] flex items-center gap-2">
                        <span>{STATUS_TEXT[sec?.status || 'missing']}</span>
                        <span>·</span>
                        <span>{EVIDENCE_TEXT[sec?.evidenceLevel || 'community']}</span>
                        {isManualProtected && <span className="text-amber-300">· 原档案含手动修改</span>}
                      </div>
                    </div>

                    <p className="text-sm text-[#d6cfc2] leading-relaxed whitespace-pre-line">
                      {sec?.content?.trim() ? sec.content : '（待补充：AI 检索未找到足够可靠的该栏目信息，留空处理。）'}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </main>
  );
};
