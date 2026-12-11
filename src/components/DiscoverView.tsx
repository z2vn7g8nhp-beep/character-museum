import React, {useMemo, useState} from 'react';
import {ArrowRight, Bookmark, Compass, Heart, Search, Sparkles} from 'lucide-react';
import {HERO_BANNER_IMAGE} from '../data/sampleArchive';
import type {ActiveRoute, ArchiveDataset} from '../types/archive';
import {searchArchive} from '../utils/archiveEngine';
import {EditorialPortraitPlate} from './EditorialPortraitPlate';

interface DiscoverViewProps {
  dataset: ArchiveDataset;
  recentlyViewedIds: string[];
  onNavigate: (route: ActiveRoute) => void;
  onOpenNewCharacter: () => void;
}

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  dataset,
  recentlyViewedIds,
  onNavigate,
  onOpenNewCharacter,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const universeMap = useMemo(() => new Map(dataset.universes.map((u) => [u.id, u])), [dataset.universes]);
  const noteByVersion = useMemo(
    () => new Map(dataset.userNotes.map((n) => [n.versionId, n])),
    [dataset.userNotes],
  );

  const searchResults = useMemo(() => searchArchive(dataset, searchQuery), [dataset, searchQuery]);

  const recentVersions = useMemo(() => {
    const map = new Map(dataset.characterVersions.map((v) => [v.id, v]));
    return recentlyViewedIds
      .map((id) => map.get(id))
      .filter((v): v is NonNullable<typeof v> => Boolean(v))
      .slice(0, 4);
  }, [dataset.characterVersions, recentlyViewedIds]);

  const favoriteVersions = useMemo(() => {
    const favIds = new Set(dataset.userNotes.filter((n) => n.isFavorite || n.isSaved).map((n) => n.versionId));
    return dataset.characterVersions.filter((v) => favIds.has(v.id)).slice(0, 4);
  }, [dataset.characterVersions, dataset.userNotes]);

  const featuredVersions = useMemo(() => dataset.characterVersions.slice(0, 4), [dataset.characterVersions]);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-8 py-10 sm:py-14 space-y-16">
      {/* Exhibition Hero + Global Search */}
      <section className="relative border border-[#f4f1ea]/10 bg-[#141418] overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-between space-y-8">
            <div className="space-y-4">
              <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#c8a96e]">
                The Universal Fictional Character Encyclopedia
              </p>
              <h1 className="font-serif text-3xl sm:text-5xl font-semibold leading-[1.12] text-[#f4f1ea]">
                跨媒体虚构人物档案馆
              </h1>
              <p className="text-sm sm:text-base text-[#d6cfc2] max-w-2xl leading-relaxed">
                以博物馆级编目标准收藏电影、剧集、漫画、动画、电子游戏与文学作品中的人物档案。按宇宙与连续性严格划分人物版本，支持联网 AI 辅助考据与私人收藏册。
              </p>
            </div>

            {/* Global Search Bar */}
            <div className="space-y-3">
              <label htmlFor="global-archive-search" className="sr-only">
                全局搜索人物、英文名、原名、别名、作品或组织
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#968f84] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="global-archive-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索姓名、英文名、别名、作品或组织…"
                  className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none pl-11 pr-4 py-3.5 text-sm text-[#f4f1ea] placeholder:text-[#7c766d]"
                />
              </div>

              {searchQuery.trim() && (
                <div
                  data-testid="global-search-results"
                  className="border border-[#f4f1ea]/15 bg-[#0e0e10] divide-y divide-[#f4f1ea]/10 max-h-80 overflow-y-auto"
                >
                  {searchResults.length === 0 ? (
                    <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-sm text-[#968f84]">
                        馆藏中尚未收录与「{searchQuery}」匹配的条目。
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate({page: 'research', presetQuery: searchQuery.trim(), presetMode: 'fandom'})
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#c8a96e] hover:text-[#dec38e] whitespace-nowrap cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        从 Fandom 抓取或 AI 考据该人物
                      </button>
                    </div>
                  ) : (
                    searchResults.map((match) => (
                      <button
                        key={`${match.kind}-${match.id}`}
                        type="button"
                        onClick={() => {
                          if (match.versionId) onNavigate({page: 'profile', versionId: match.versionId});
                          else if (match.workId) onNavigate({page: 'worlds', selectedWorkId: match.workId});
                          else if (match.universeId) onNavigate({page: 'worlds', selectedUniverseId: match.universeId});
                        }}
                        className="w-full text-left px-4 py-3 hover:bg-[#1a1a20] transition-colors flex items-center justify-between gap-4 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#f4f1ea] truncate">{match.title}</p>
                          <p className="text-xs text-[#968f84] truncate mt-0.5">{match.subtitle}</p>
                        </div>
                        <span className="text-xs text-[#c8a96e] whitespace-nowrap shrink-0">{match.matchedBy}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate({page: 'research', presetMode: 'fandom'})}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#c8a96e] text-[#0e0e10] text-sm font-semibold hover:bg-[#dec38e] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Fandom 百科抓取 / AI 研究
              </button>
              <button
                type="button"
                onClick={onOpenNewCharacter}
                className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#f4f1ea]/20 text-[#f4f1ea] text-sm font-medium hover:border-[#c8a96e] hover:text-[#c8a96e] transition-colors whitespace-nowrap cursor-pointer"
              >
                手动新建档案
              </button>
              <button
                type="button"
                onClick={() => onNavigate({page: 'collection'})}
                className="inline-flex items-center gap-1.5 text-sm text-[#d6cfc2] hover:text-[#c8a96e] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Bookmark className="w-4 h-4" />
                进入我的收藏馆
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[260px] lg:min-h-full border-t lg:border-t-0 lg:border-l border-[#f4f1ea]/10">
            <img
              src={HERO_BANNER_IMAGE}
              alt="Character Archive 馆藏阅览厅"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0e0e10]/85 via-transparent to-transparent" />
            <div className="absolute bottom-5 left-6 right-6 flex items-end justify-between text-xs text-[#d6cfc2]">
              <div className="font-mono tabular-nums space-y-1">
                <p>
                  {dataset.characters.length} 位人物身份 · {dataset.characterVersions.length} 个独立版本
                </p>
                <p className="text-[#968f84]">
                  {dataset.universes.length} 个宇宙 · {dataset.works.length} 部收录作品
                </p>
              </div>
              <span className="font-serif italic text-[#c8a96e]">Archive Salon</span>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Exhibition */}
      <section className="space-y-6">
        <div className="flex items-end justify-between border-b border-[#f4f1ea]/10 pb-4">
          <div>
            <p className="text-xs font-mono tracking-widest text-[#968f84]">01 / CURATED EXHIBITION</p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold mt-1">精选角色档案</h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({page: 'characters'})}
            className="inline-flex items-center gap-1.5 text-sm text-[#c8a96e] hover:text-[#dec38e] whitespace-nowrap cursor-pointer"
          >
            浏览全部人物
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {featuredVersions.length === 0 ? (
          <div className="border border-[#f4f1ea]/10 bg-[#141418] p-10 text-center space-y-4">
            <p className="font-serif text-xl text-[#f4f1ea]">您的私人档案馆目前为空</p>
            <p className="text-sm text-[#968f84]">
              您可以手动创建第一位虚构人物，使用 AI 联网研究生成档案草稿，或在右上角「档案馆与备份」中导入示例馆藏。
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={onOpenNewCharacter}
                className="px-5 py-2.5 bg-[#c8a96e] text-[#0e0e10] text-sm font-semibold hover:bg-[#dec38e] cursor-pointer"
              >
                新建人物档案
              </button>
              <button
                type="button"
                onClick={() => onNavigate({page: 'research'})}
                className="px-5 py-2.5 border border-[#f4f1ea]/20 text-sm text-[#f4f1ea] hover:border-[#c8a96e] cursor-pointer"
              >
                开启 AI 研究
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredVersions.map((ver) => {
              const uni = universeMap.get(ver.universeId);
              const note = noteByVersion.get(ver.id);
              return (
                <article key={ver.id} className="group flex flex-col">
                  <button
                    type="button"
                    onClick={() => onNavigate({page: 'profile', versionId: ver.id})}
                    className="text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#c8a96e] cursor-pointer"
                  >
                    <EditorialPortraitPlate
                      src={ver.portraitUrl}
                      alt={`${ver.displayNameZh} (${ver.versionLabel})`}
                      title={ver.displayNameZh || ver.displayNameEn}
                      subtitle={ver.versionLabel}
                      accessionCode={ver.accessionCode}
                    />
                    <div className="pt-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#968f84]">
                        <span className="truncate">
                          {uni?.nameZh || uni?.nameEn || '独立宇宙'} · {ver.primaryMedium}
                        </span>
                        {note?.isFavorite && (
                          <Heart className="w-3.5 h-3.5 text-[#c8a96e] fill-[#c8a96e] shrink-0" aria-label="已最爱" />
                        )}
                      </div>
                      <h3 className="font-serif text-xl font-semibold text-[#f4f1ea] group-hover:text-[#c8a96e] transition-colors">
                        {ver.displayNameZh || ver.displayNameEn}
                      </h3>
                      <p className="text-xs text-[#d6cfc2] truncate">
                        {ver.displayNameEn} · {ver.versionLabel}
                      </p>
                      {ver.isSample && (
                        <p className="text-[11px] font-mono text-[#c8a96e]/80 pt-0.5">示例档案 · 可删除</p>
                      )}
                    </div>
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Two-Column Editorial Split: Recently Viewed & Recent Collection */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-10 border-t border-[#f4f1ea]/10 pt-12">
        <div className="space-y-5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-2xl font-semibold">最近浏览</h2>
            <span className="text-xs font-mono text-[#968f84] tabular-nums">{recentVersions.length} 条记录</span>
          </div>
          {recentVersions.length === 0 ? (
            <p className="text-sm text-[#968f84] py-6 border-t border-[#f4f1ea]/10">
              点击任意人物档案后，您最近翻阅过的版本将在此留痕。
            </p>
          ) : (
            <div className="divide-y divide-[#f4f1ea]/10 border-t border-b border-[#f4f1ea]/10">
              {recentVersions.map((ver) => {
                const uni = universeMap.get(ver.universeId);
                return (
                  <button
                    key={ver.id}
                    type="button"
                    onClick={() => onNavigate({page: 'profile', versionId: ver.id})}
                    className="w-full py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#16161a] px-2 -mx-2 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="font-serif text-lg text-[#f4f1ea] truncate">
                        {ver.displayNameZh || ver.displayNameEn}
                      </p>
                      <p className="text-xs text-[#968f84] truncate">
                        {ver.versionLabel} · {uni?.nameZh || uni?.nameEn || '未分类宇宙'}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-[#968f84] shrink-0">{ver.accessionCode}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-2xl font-semibold">最近收藏</h2>
            <button
              type="button"
              onClick={() => onNavigate({page: 'collection'})}
              className="text-xs text-[#c8a96e] hover:text-[#dec38e] cursor-pointer"
            >
              打开收藏馆 →
            </button>
          </div>
          {favoriteVersions.length === 0 ? (
            <p className="text-sm text-[#968f84] py-6 border-t border-[#f4f1ea]/10">
              尚未收藏角色。您可以在人物详情页点击收藏、评分并撰写私人笔记。
            </p>
          ) : (
            <div className="divide-y divide-[#f4f1ea]/10 border-t border-b border-[#f4f1ea]/10">
              {favoriteVersions.map((ver) => {
                const note = noteByVersion.get(ver.id);
                return (
                  <button
                    key={ver.id}
                    type="button"
                    onClick={() => onNavigate({page: 'profile', versionId: ver.id})}
                    className="w-full py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#16161a] px-2 -mx-2 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="font-serif text-lg text-[#f4f1ea] truncate">
                        {ver.displayNameZh || ver.displayNameEn}
                      </p>
                      <p className="text-xs text-[#968f84] truncate">
                        {note?.cardMotto || ver.versionLabel}
                      </p>
                    </div>
                    <span className="text-xs font-mono text-[#c8a96e] shrink-0 tabular-nums">
                      {note?.rating ? `★ ${note.rating.toFixed(1)}` : '已收藏'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Universes & Works Portal */}
      <section className="space-y-6 border-t border-[#f4f1ea]/10 pt-12">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-mono tracking-widest text-[#968f84]">02 / WORLDS & CONTINUITIES</p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold mt-1">宇宙与作品入口</h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({page: 'worlds'})}
            className="inline-flex items-center gap-1.5 text-sm text-[#c8a96e] hover:text-[#dec38e] whitespace-nowrap cursor-pointer"
          >
            <Compass className="w-4 h-4" />
            全部世界与作品
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {dataset.universes.slice(0, 4).map((uni) => {
            const countVers = dataset.characterVersions.filter((v) => v.universeId === uni.id).length;
            const countWorks = dataset.works.filter((w) => w.universeId === uni.id).length;
            return (
              <button
                key={uni.id}
                type="button"
                onClick={() => onNavigate({page: 'worlds', selectedUniverseId: uni.id})}
                className="text-left border border-[#f4f1ea]/10 bg-[#141418] hover:border-[#c8a96e]/50 p-6 transition-colors flex flex-col justify-between gap-5 cursor-pointer"
              >
                <div className="space-y-2">
                  <p className="font-mono text-xs text-[#c8a96e]">{uni.designation || 'UNIVERSE'}</p>
                  <h3 className="font-serif text-xl font-semibold text-[#f4f1ea]">
                    {uni.nameZh || uni.nameEn}
                  </h3>
                  <p className="text-xs text-[#968f84] line-clamp-2 leading-relaxed">{uni.description}</p>
                </div>
                <p className="text-xs font-mono text-[#968f84] border-t border-[#f4f1ea]/10 pt-3 tabular-nums">
                  {countVers} 个版本 · {countWorks} 部作品
                </p>
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
};
