import React, {useState} from 'react';
import {
  BookOpen,
  Download,
  ExternalLink,
  Link2,
  Loader2,
  Search,
  Sparkles,
} from 'lucide-react';
import type {GroundedSourceDraft, ResearchDraftPayload} from '../types/archive';
import {
  POPULAR_FANDOM_WIKIS,
  normalizeFandomSubdomain,
  parseFandomUrl,
} from '../utils/fandomParser';
import {isSafeHttpOrAssetUrl} from '../utils/archiveEngine';

export interface FandomSearchResultItem {
  pageid: number;
  title: string;
  snippet: string;
  wordcount: number;
  timestamp: string;
  url: string;
  thumbnailUrl: string;
}

export interface FandomFetchSuccessPayload {
  draft: ResearchDraftPayload;
  groundingSources: GroundedSourceDraft[];
  searchQueries: string[];
  fandomMeta: {
    wiki: string;
    lang: string;
    siteName: string;
    pageTitle: string;
    pageUrl: string;
    infoboxCount: number;
    sectionCount: number;
    translatedWithAi: boolean;
    translationNote: string;
  };
}

interface FandomImportPanelProps {
  initialQuery?: string;
  onFetched: (payload: FandomFetchSuccessPayload) => void;
  onError: (msg: string | null) => void;
}

export const FandomImportPanel: React.FC<FandomImportPanelProps> = ({
  initialQuery = '',
  onFetched,
  onError,
}) => {
  const [wiki, setWiki] = useState('marvelcinematicuniverse');
  const [lang, setLang] = useState('');
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [directUrl, setDirectUrl] = useState('');
  const [translateWithAi, setTranslateWithAi] = useState(true);

  const [searching, setSearching] = useState(false);
  const [fetchingTitle, setFetchingTitle] = useState<string | null>(null);
  const [results, setResults] = useState<FandomSearchResultItem[]>([]);
  const [searchedMeta, setSearchedMeta] = useState<{wiki: string; lang: string; query: string} | null>(null);

  const handleSelectPreset = (presetWiki: string, sampleQuery: string) => {
    setWiki(presetWiki);
    setLang('');
    setResults([]);
    setSearchedMeta(null);
    if (!searchQuery.trim()) {
      setSearchQuery(sampleQuery);
    }
    onError(null);
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    onError(null);

    const safeWiki = normalizeFandomSubdomain(wiki);
    if (!safeWiki) {
      onError('请输入有效的 Fandom 子域名（例如：marvelcinematicuniverse、dune、starwars、onepiece）。');
      return;
    }
    if (!searchQuery.trim()) {
      onError('请输入要检索的人物或词条关键词（例如：Spider-Man、Paul Atreides、Geralt）。');
      return;
    }

    setSearching(true);
    try {
      const resp = await fetch('/api/fandom/search', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          wiki: safeWiki,
          lang,
          query: searchQuery.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        onError(data?.error || '检索 Fandom 词条失败。');
        return;
      }
      setResults(Array.isArray(data.results) ? data.results : []);
      setSearchedMeta({wiki: data.wiki || safeWiki, lang: data.lang || lang, query: searchQuery.trim()});
    } catch {
      onError('无法连接服务端 Fandom 检索接口，请稍后重试。');
    } finally {
      setSearching(false);
    }
  };

  const handleFetchArticle = async (params: {url?: string; wiki?: string; lang?: string; title?: string}) => {
    onError(null);

    if (params.url) {
      const parsed = parseFandomUrl(params.url);
      if (!parsed) {
        onError(
          '链接格式无效：仅支持 *.fandom.com 词条链接（例如：https://dune.fandom.com/wiki/Paul_Atreides）。',
        );
        return;
      }
      setFetchingTitle(parsed.title);
    } else {
      setFetchingTitle(params.title || 'Fandom 词条');
    }

    try {
      const resp = await fetch('/api/fandom/fetch', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          ...params,
          translateWithAi,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        onError(data?.error || '抓取 Fandom 词条失败。');
        return;
      }
      onFetched({
        draft: data.draft,
        groundingSources: Array.isArray(data.groundingSources) ? data.groundingSources : [],
        searchQueries: Array.isArray(data.searchQueries) ? data.searchQueries : [],
        fandomMeta: data.fandomMeta,
      });
    } catch {
      onError('抓取 Fandom 词条时网络请求失败，请检查网络连接后重试。');
    } finally {
      setFetchingTitle(null);
    }
  };

  const handleDirectUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!directUrl.trim()) {
      onError('请先粘贴完整的 Fandom 人物词条 URL。');
      return;
    }
    void handleFetchArticle({url: directUrl.trim()});
  };

  return (
    <div className="space-y-6">
      {/* Option A: Direct Fandom URL Import */}
      <form
        onSubmit={handleDirectUrlSubmit}
        className="border border-[#f4f1ea]/10 bg-[#141418] p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] tracking-widest text-[#c8a96e]">DIRECT URL FETCH</p>
            <h2 className="font-serif text-xl font-semibold text-[#f4f1ea] mt-0.5">
              方式一：粘贴任意 Fandom 人物链接一键抓取
            </h2>
          </div>
          <span className="text-xs text-[#968f84]">自动解析 Infobox · 关系/装备 · 14 卷正文</span>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Link2 className="w-4 h-4 text-[#968f84] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="fandom-direct-url" className="sr-only">
              Fandom 人物词条链接
            </label>
            <input
              id="fandom-direct-url"
              type="text"
              value={directUrl}
              onChange={(e) => setDirectUrl(e.target.value)}
              placeholder="例如：https://dune.fandom.com/wiki/Paul_Atreides 或 https://marvelcinematicuniverse.fandom.com/wiki/Spider-Man"
              className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none pl-10 pr-4 py-3 text-sm text-[#f4f1ea] placeholder:text-[#7c766d]"
            />
          </div>
          <button
            type="submit"
            disabled={Boolean(fetchingTitle)}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#c8a96e] text-[#0e0e10] text-sm font-semibold hover:bg-[#dec38e] disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {fetchingTitle ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {fetchingTitle ? '正在抓取…' : '抓取该链接'}
          </button>
        </div>

        <label className="inline-flex items-center gap-2.5 text-xs text-[#d6cfc2] cursor-pointer select-none pt-1">
          <input
            type="checkbox"
            checked={translateWithAi}
            onChange={(e) => setTranslateWithAi(e.target.checked)}
            className="accent-[#c8a96e]"
          />
          <Sparkles className="w-3.5 h-3.5 text-[#c8a96e] shrink-0" />
          <span>抓取英文词条后自动翻译为简体中文（优先 AI 百科精译，配额受限时自动切换免费快速翻译；取消勾选则保留英文原文）</span>
        </label>
      </form>

      {/* Option B: Browse / Search any Fandom Wiki */}
      <section className="border border-[#f4f1ea]/10 bg-[#141418] p-6 space-y-5">
        <div className="space-y-1">
          <p className="font-mono text-[11px] tracking-widest text-[#c8a96e]">WIKI SEARCH &amp; EXTRACTION</p>
          <h2 className="font-serif text-xl font-semibold text-[#f4f1ea]">
            方式二：选择热门 Fandom 百科或输入任意子站点检索
          </h2>
        </div>

        {/* Popular Fandom Wiki Selector */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5" role="group" aria-label="热门 Fandom 百科快捷选择">
          {POPULAR_FANDOM_WIKIS.map((preset) => {
            const active = wiki.trim().toLowerCase() === preset.wiki;
            return (
              <button
                key={preset.wiki}
                type="button"
                onClick={() => handleSelectPreset(preset.wiki, preset.sampleQuery)}
                className={`text-left px-3.5 py-2.5 border text-xs transition-colors cursor-pointer ${
                  active
                    ? 'border-[#c8a96e] bg-[#1e1d24] text-[#f4f1ea]'
                    : 'border-[#f4f1ea]/10 bg-[#0e0e10] text-[#d6cfc2] hover:border-[#f4f1ea]/30'
                }`}
              >
                <p className="font-medium truncate">{preset.label}</p>
                <p className="font-mono text-[10px] text-[#968f84] truncate mt-0.5">{preset.wiki}.fandom.com</p>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSearch} className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2">
          <div className="md:col-span-4">
            <label htmlFor="fandom-wiki-subdomain" className="block text-xs text-[#d6cfc2] mb-1.5">
              Fandom 子站点名（*.fandom.com）
            </label>
            <input
              id="fandom-wiki-subdomain"
              type="text"
              value={wiki}
              onChange={(e) => setWiki(e.target.value)}
              placeholder="例如：marvelcinematicuniverse / dune"
              className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-3.5 py-2.5 text-sm text-[#f4f1ea]"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="fandom-wiki-lang" className="block text-xs text-[#d6cfc2] mb-1.5">
              语言分支
            </label>
            <select
              id="fandom-wiki-lang"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-3 py-2.5 text-sm text-[#f4f1ea]"
            >
              <option value="">英文主站（最全）</option>
              <option value="zh">中文站 (/zh)</option>
              <option value="ja">日文站 (/ja)</option>
            </select>
          </div>

          <div className="md:col-span-4">
            <label htmlFor="fandom-search-query" className="block text-xs text-[#d6cfc2] mb-1.5">
              人物 / 词条关键词
            </label>
            <input
              id="fandom-search-query"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="例如：Spider-Man / Paul Atreides / Geralt"
              className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-3.5 py-2.5 text-sm text-[#f4f1ea]"
            />
          </div>

          <div className="md:col-span-2 flex items-end">
            <button
              type="submit"
              disabled={searching || Boolean(fetchingTitle)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-[#c8a96e] text-[#c8a96e] hover:bg-[#c8a96e] hover:text-[#0e0e10] text-sm font-medium transition-colors disabled:opacity-50 cursor-pointer"
            >
              {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              检索词条
            </button>
          </div>
        </form>

        {/* Fetching full article banner */}
        {fetchingTitle && (
          <div className="border border-[#c8a96e]/40 bg-[#18171d] p-5 flex items-center gap-3.5 text-sm text-[#f4f1ea]">
            <Loader2 className="w-5 h-5 text-[#c8a96e] animate-spin shrink-0" />
            <div>
              <p className="font-medium">正在通过 Fandom 官方 MediaWiki API 抓取「{fetchingTitle}」…</p>
              <p className="text-xs text-[#968f84] mt-0.5">
                {translateWithAi
                  ? '正在解析 Infobox 设定表、人物肖像、全部正文分节，并尝试进行 AI 中文编译…'
                  : '正在解析 Infobox 设定表、高分辨率人物肖像与完整正文分节…'}
              </p>
            </div>
          </div>
        )}

        {/* Search Results List */}
        {searchedMeta && !searching && (
          <div className="border-t border-[#f4f1ea]/10 pt-5 space-y-3" data-testid="fandom-search-results">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#968f84]">
              <span className="inline-flex items-center gap-1.5 text-[#d6cfc2]">
                <BookOpen className="w-3.5 h-3.5 text-[#c8a96e]" />
                在 <span className="font-mono text-[#c8a96e]">{searchedMeta.wiki}.fandom.com{searchedMeta.lang ? `/${searchedMeta.lang}` : ''}</span> 中找到 {results.length} 条匹配词条
              </span>
              <span>点击任意条目即可完整抓取并进入入库审核</span>
            </div>

            {results.length === 0 ? (
              <p className="text-sm text-[#968f84] py-6 text-center border border-[#f4f1ea]/10 bg-[#0e0e10]">
                未在该站点找到「{searchedMeta.query}」。英文主站通常覆盖最全，建议尝试英文原名或切换语言分支。
              </p>
            ) : (
              <div className="divide-y divide-[#f4f1ea]/10 border border-[#f4f1ea]/10 bg-[#0e0e10]">
                {results.map((item) => (
                  <div
                    key={item.pageid}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#16161b] transition-colors"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      {item.thumbnailUrl ? (
                        <img
                          src={item.thumbnailUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                          className="w-12 h-14 object-cover object-top border border-[#f4f1ea]/15 shrink-0 bg-[#141418]"
                        />
                      ) : (
                        <div className="w-12 h-14 border border-[#f4f1ea]/10 bg-[#141418] flex items-center justify-center shrink-0 text-[10px] font-mono text-[#968f84]">
                          WIKI
                        </div>
                      )}
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-serif text-lg font-semibold text-[#f4f1ea] truncate">
                            {item.title}
                          </h3>
                          {item.wordcount > 0 && (
                            <span className="font-mono text-[11px] text-[#968f84] tabular-nums">
                              约 {item.wordcount.toLocaleString()} 词
                            </span>
                          )}
                        </div>
                        {item.snippet && (
                          <p className="text-xs text-[#968f84] line-clamp-2 leading-relaxed">{item.snippet}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {isSafeHttpOrAssetUrl(item.url) && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-[#968f84] hover:text-[#f4f1ea]"
                        >
                          原页
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        disabled={Boolean(fetchingTitle)}
                        onClick={() =>
                          void handleFetchArticle({
                            wiki: searchedMeta.wiki,
                            lang: searchedMeta.lang,
                            title: item.title,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#c8a96e] text-[#0e0e10] text-xs font-semibold hover:bg-[#dec38e] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        抓取完整词条
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
