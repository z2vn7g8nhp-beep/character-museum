import React, {useMemo, useState} from 'react';
import {Bookmark, Heart, Plus, Search, Sparkles} from 'lucide-react';
import type {ActiveRoute, ArchiveDataset} from '../types/archive';
import {getProfileCompleteness} from '../utils/archiveEngine';
import {EditorialPortraitPlate} from './EditorialPortraitPlate';

interface CharactersDirectoryViewProps {
  dataset: ArchiveDataset;
  onNavigate: (route: ActiveRoute) => void;
  onOpenNewCharacter: () => void;
  onToggleFavorite: (versionId: string) => void;
}

export const CharactersDirectoryView: React.FC<CharactersDirectoryViewProps> = ({
  dataset,
  onNavigate,
  onOpenNewCharacter,
  onToggleFavorite,
}) => {
  const [query, setQuery] = useState('');
  const [selectedUniverse, setSelectedUniverse] = useState('all');
  const [selectedMedium, setSelectedMedium] = useState('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sortBy, setSortBy] = useState<'updated' | 'name' | 'completeness'>('updated');

  const universeMap = useMemo(() => new Map(dataset.universes.map((u) => [u.id, u])), [dataset.universes]);
  const franchiseMap = useMemo(() => new Map(dataset.franchises.map((f) => [f.id, f])), [dataset.franchises]);
  const noteByVersion = useMemo(() => new Map(dataset.userNotes.map((n) => [n.versionId, n])), [dataset.userNotes]);

  const mediums = useMemo(() => {
    const set = new Set<string>();
    for (const v of dataset.characterVersions) if (v.primaryMedium) set.add(v.primaryMedium);
    return Array.from(set).sort();
  }, [dataset.characterVersions]);

  const filteredVersions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = dataset.characterVersions.filter((ver) => {
      if (selectedUniverse !== 'all' && ver.universeId !== selectedUniverse) return false;
      if (selectedMedium !== 'all' && ver.primaryMedium !== selectedMedium) return false;
      if (onlyFavorites) {
        const note = noteByVersion.get(ver.id);
        if (!note?.isFavorite && !note?.isSaved) return false;
      }
      if (q) {
        const uni = universeMap.get(ver.universeId);
        const fran = franchiseMap.get(ver.franchiseId);
        const aliases = dataset.aliases.filter((a) => a.versionId === ver.id || a.characterId === ver.characterId);
        const haystack = [
          ver.displayNameZh,
          ver.displayNameEn,
          ver.originalName,
          ver.versionLabel,
          ver.accessionCode,
          uni?.nameZh,
          uni?.nameEn,
          fran?.nameZh,
          fran?.nameEn,
          ...aliases.map((a) => a.name),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'name') {
        return (a.displayNameZh || a.displayNameEn).localeCompare(b.displayNameZh || b.displayNameEn, 'zh-CN');
      }
      if (sortBy === 'completeness') {
        return getProfileCompleteness(b).filled - getProfileCompleteness(a).filled;
      }
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
  }, [
    dataset.aliases,
    dataset.characterVersions,
    franchiseMap,
    noteByVersion,
    onlyFavorites,
    query,
    selectedMedium,
    selectedUniverse,
    sortBy,
    universeMap,
  ]);

  const versionCountByChar = useMemo(() => {
    const counts = new Map<string, number>();
    for (const v of dataset.characterVersions) {
      counts.set(v.characterId, (counts.get(v.characterId) || 0) + 1);
    }
    return counts;
  }, [dataset.characterVersions]);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-8 py-10 sm:py-14 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#f4f1ea]/10 pb-6">
        <div className="space-y-2">
          <p className="text-xs font-mono tracking-widest text-[#c8a96e]">CHARACTER ENCYCLOPEDIA</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold">人物百科名录</h1>
          <p className="text-sm text-[#968f84]">
            共收录 <span className="font-mono text-[#f4f1ea] tabular-nums">{dataset.characters.length}</span> 位独立人物身份，
            <span className="font-mono text-[#f4f1ea] tabular-nums"> {dataset.characterVersions.length}</span> 个平行宇宙与改编版本。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate({page: 'research'})}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#c8a96e]/50 text-[#c8a96e] text-sm font-medium hover:bg-[#c8a96e] hover:text-[#0e0e10] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            AI 研究新增
          </button>
          <button
            type="button"
            onClick={onOpenNewCharacter}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#c8a96e] text-[#0e0e10] text-sm font-semibold hover:bg-[#dec38e] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            新增人物档案
          </button>
        </div>
      </div>

      {/* Filter & Sort Toolbar */}
      <section aria-label="人物筛选与排序" className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5 relative">
          <Search className="w-4 h-4 text-[#968f84] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <label htmlFor="characters-filter-search" className="sr-only">
            筛选人物
          </label>
          <input
            id="characters-filter-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="按中英文名、别名、版本或编号筛选…"
            className="w-full bg-[#141418] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none pl-10 pr-4 py-2.5 text-sm text-[#f4f1ea] placeholder:text-[#7c766d]"
          />
        </div>

        <div className="md:col-span-3">
          <label htmlFor="universe-filter" className="sr-only">
            按宇宙筛选
          </label>
          <select
            id="universe-filter"
            value={selectedUniverse}
            onChange={(e) => setSelectedUniverse(e.target.value)}
            className="w-full bg-[#141418] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-3 py-2.5 text-sm text-[#f4f1ea]"
          >
            <option value="all">全部宇宙</option>
            {dataset.universes.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nameZh || u.nameEn}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <label htmlFor="medium-filter" className="sr-only">
            按媒介筛选
          </label>
          <select
            id="medium-filter"
            value={selectedMedium}
            onChange={(e) => setSelectedMedium(e.target.value)}
            className="w-full bg-[#141418] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-3 py-2.5 text-sm text-[#f4f1ea]"
          >
            <option value="all">全部媒介</option>
            {mediums.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <label htmlFor="sort-characters" className="sr-only">
            排序方式
          </label>
          <select
            id="sort-characters"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'updated' | 'name' | 'completeness')}
            className="w-full bg-[#141418] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-3 py-2.5 text-sm text-[#f4f1ea]"
          >
            <option value="updated">最近更新</option>
            <option value="name">姓名排序</option>
            <option value="completeness">资料完整度</option>
          </select>
        </div>
      </section>

      <div className="flex items-center justify-between text-xs text-[#968f84]">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setOnlyFavorites((prev) => !prev)}
            className={`px-3 py-1.5 border transition-colors cursor-pointer ${
              onlyFavorites
                ? 'border-[#c8a96e] bg-[#c8a96e]/15 text-[#f4f1ea]'
                : 'border-[#f4f1ea]/15 text-[#968f84] hover:text-[#f4f1ea]'
            }`}
          >
            仅看已收藏 / 最爱
          </button>
          {(query || selectedUniverse !== 'all' || selectedMedium !== 'all' || onlyFavorites) && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedUniverse('all');
                setSelectedMedium('all');
                setOnlyFavorites(false);
              }}
              className="text-[#c8a96e] hover:text-[#dec38e] cursor-pointer"
            >
              重置筛选
            </button>
          )}
        </div>
        <span className="font-mono tabular-nums">显示 {filteredVersions.length} 条档案</span>
      </div>

      {/* Character Grid */}
      {filteredVersions.length === 0 ? (
        <div className="border border-[#f4f1ea]/10 bg-[#141418] p-12 text-center space-y-3">
          <p className="font-serif text-xl">没有符合当前条件的人物档案</p>
          <p className="text-sm text-[#968f84]">您可以调整筛选条件，或直接新建一份独立版本档案。</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-7">
          {filteredVersions.map((ver) => {
            const uni = universeMap.get(ver.universeId);
            const fran = franchiseMap.get(ver.franchiseId);
            const note = noteByVersion.get(ver.id);
            const comp = getProfileCompleteness(ver);
            const siblingCount = versionCountByChar.get(ver.characterId) || 1;

            return (
              <article
                key={ver.id}
                className="group border border-[#f4f1ea]/10 bg-[#141418] hover:border-[#c8a96e]/40 transition-colors flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => onNavigate({page: 'profile', versionId: ver.id})}
                  className="text-left block w-full cursor-pointer"
                >
                  <EditorialPortraitPlate
                    src={ver.portraitUrl}
                    alt={`${ver.displayNameZh} — ${ver.versionLabel}`}
                    title={ver.displayNameZh || ver.displayNameEn}
                    subtitle={ver.versionLabel}
                    accessionCode={ver.accessionCode}
                    className="border-0 border-b border-[#f4f1ea]/10"
                  />
                </button>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#968f84]">
                      <span className="truncate">
                        {fran?.nameZh || fran?.nameEn || '独立作品'} · {uni?.nameZh || uni?.nameEn || '未知宇宙'}
                      </span>
                      <span className="font-mono shrink-0">{ver.primaryMedium}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onNavigate({page: 'profile', versionId: ver.id})}
                      className="text-left block w-full cursor-pointer"
                    >
                      <h2 className="font-serif text-2xl font-semibold text-[#f4f1ea] group-hover:text-[#c8a96e] transition-colors">
                        {ver.displayNameZh || ver.displayNameEn}
                      </h2>
                      <p className="text-xs text-[#d6cfc2] mt-0.5 truncate">{ver.displayNameEn}</p>
                    </button>

                    <p className="text-xs text-[#c8a96e] pt-1">
                      版本：{ver.versionLabel}
                      {siblingCount > 1 && (
                        <span className="text-[#968f84]"> · 共 {siblingCount} 个同位体</span>
                      )}
                    </p>
                  </div>

                  <div className="border-t border-[#f4f1ea]/10 pt-3 flex items-center justify-between text-xs text-[#968f84]">
                    <span className="font-mono tabular-nums">
                      资料 {comp.filled}/{comp.total}
                      {ver.isSample ? ' · 示例' : ''}
                    </span>

                    <div className="flex items-center gap-2">
                      {note?.isSaved && (
                        <Bookmark className="w-3.5 h-3.5 text-[#c8a96e] fill-[#c8a96e]" aria-label="已收藏" />
                      )}
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(ver.id)}
                        aria-label={
                          note?.isFavorite
                            ? `取消最爱 ${ver.displayNameZh || ver.displayNameEn}`
                            : `设为最爱 ${ver.displayNameZh || ver.displayNameEn}`
                        }
                        className="p-1.5 hover:text-[#c8a96e] transition-colors cursor-pointer"
                      >
                        <Heart
                          className={`w-4 h-4 ${
                            note?.isFavorite ? 'text-[#c8a96e] fill-[#c8a96e]' : 'text-[#968f84]'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
};
