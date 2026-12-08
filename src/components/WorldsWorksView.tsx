import React, {useMemo, useState} from 'react';
import {ArrowLeft, Plus} from 'lucide-react';
import type {ActiveRoute, ArchiveDataset} from '../types/archive';
import {getCharactersInWork} from '../utils/archiveEngine';
import {EditorialPortraitPlate} from './EditorialPortraitPlate';

interface WorldsWorksViewProps {
  dataset: ArchiveDataset;
  selectedWorkId?: string;
  selectedUniverseId?: string;
  onNavigate: (route: ActiveRoute) => void;
  onCreateWork: (payload: {
    titleZh: string;
    titleEn: string;
    workType: string;
    releaseYear: string;
    franchiseId: string;
    universeId: string;
    synopsis: string;
  }) => Promise<void>;
  onCreateUniverse: (payload: {
    franchiseId: string;
    nameZh: string;
    nameEn: string;
    designation: string;
    description: string;
  }) => Promise<void>;
}

const WORK_TYPES = ['Film', 'TV Series', 'Season', 'Episode', 'Comic Series', 'Comic Issue', 'Video Game', 'Novel', 'Chapter', 'Animation'];

export const WorldsWorksView: React.FC<WorldsWorksViewProps> = ({
  dataset,
  selectedWorkId,
  selectedUniverseId,
  onNavigate,
  onCreateWork,
  onCreateUniverse,
}) => {
  const [activeUniverseFilter, setActiveUniverseFilter] = useState(selectedUniverseId || 'all');
  const [activeTypeFilter, setActiveTypeFilter] = useState('all');
  const [showNewWork, setShowNewWork] = useState(false);
  const [showNewUniverse, setShowNewUniverse] = useState(false);

  // New Work form
  const [workTitleZh, setWorkTitleZh] = useState('');
  const [workTitleEn, setWorkTitleEn] = useState('');
  const [workType, setWorkType] = useState('Film');
  const [releaseYear, setReleaseYear] = useState('');
  const [workFranchiseId, setWorkFranchiseId] = useState(dataset.franchises[0]?.id || '');
  const [workUniverseId, setWorkUniverseId] = useState(dataset.universes[0]?.id || '');
  const [workSynopsis, setWorkSynopsis] = useState('');

  // New Universe form
  const [uniNameZh, setUniNameZh] = useState('');
  const [uniNameEn, setUniNameEn] = useState('');
  const [uniDesignation, setUniDesignation] = useState('');
  const [uniFranchiseId, setUniFranchiseId] = useState(dataset.franchises[0]?.id || '');
  const [uniDesc, setUniDesc] = useState('');

  const selectedWork = selectedWorkId ? dataset.works.find((w) => w.id === selectedWorkId) : undefined;

  const filteredWorks = useMemo(() => {
    return dataset.works.filter((w) => {
      if (activeUniverseFilter !== 'all' && w.universeId !== activeUniverseFilter) return false;
      if (activeTypeFilter !== 'all' && w.workType !== activeTypeFilter) return false;
      return true;
    });
  }, [dataset.works, activeUniverseFilter, activeTypeFilter]);

  const handleWorkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workTitleZh.trim() && !workTitleEn.trim()) return;
    await onCreateWork({
      titleZh: workTitleZh.trim(),
      titleEn: workTitleEn.trim(),
      workType,
      releaseYear: releaseYear.trim(),
      franchiseId: workFranchiseId,
      universeId: workUniverseId,
      synopsis: workSynopsis.trim(),
    });
    setWorkTitleZh('');
    setWorkTitleEn('');
    setReleaseYear('');
    setWorkSynopsis('');
    setShowNewWork(false);
  };

  const handleUniverseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uniNameZh.trim() && !uniNameEn.trim()) return;
    await onCreateUniverse({
      franchiseId: uniFranchiseId,
      nameZh: uniNameZh.trim(),
      nameEn: uniNameEn.trim(),
      designation: uniDesignation.trim(),
      description: uniDesc.trim(),
    });
    setUniNameZh('');
    setUniNameEn('');
    setUniDesignation('');
    setUniDesc('');
    setShowNewUniverse(false);
  };

  // Dedicated Work Detail Page
  if (selectedWork) {
    const franchise = dataset.franchises.find((f) => f.id === selectedWork.franchiseId);
    const universe = dataset.universes.find((u) => u.id === selectedWork.universeId);
    const continuity = dataset.continuities.find((c) => c.id === selectedWork.continuityId);
    const units = dataset.workUnits.filter((u) => u.workId === selectedWork.id);
    const linkedCharacters = getCharactersInWork(dataset, selectedWork.id);

    return (
      <main className="max-w-6xl mx-auto px-4 sm:px-8 py-10 sm:py-14 space-y-12">
        <button
          type="button"
          onClick={() => onNavigate({page: 'worlds'})}
          className="inline-flex items-center gap-1.5 text-xs text-[#968f84] hover:text-[#f4f1ea] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          返回世界与作品目录
        </button>

        <header className="border-b border-[#f4f1ea]/10 pb-8 space-y-4">
          <p className="font-mono text-xs tracking-widest text-[#c8a96e]">
            {[selectedWork.workType, selectedWork.releaseYear, universe?.designation || universe?.nameEn]
              .filter(Boolean)
              .join(' / ')}
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#f4f1ea]">
            {selectedWork.titleZh || selectedWork.titleEn}
          </h1>
          {selectedWork.titleEn && (
            <p className="font-serif text-xl text-[#968f84]">{selectedWork.titleEn}</p>
          )}
          <p className="archive-prose text-base pt-2">
            {selectedWork.synopsis || '作品简介待补充。'}
          </p>
          <div className="pt-2 text-xs text-[#968f84] flex flex-wrap gap-x-6 gap-y-2">
            <span>所属系列：{franchise?.nameZh || franchise?.nameEn || '独立作品'}</span>
            <span>所属宇宙：{universe?.nameZh || universe?.nameEn || '待补充'}</span>
            <span>所属连续性：{continuity?.name || '主连续性'}</span>
          </div>
        </header>

        {/* Work Units (Seasons / Episodes / Issues / Chapters) */}
        {units.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-serif text-2xl font-semibold">分集 / 章节 / 关键幕次 ({units.length})</h2>
            <div className="divide-y divide-[#f4f1ea]/10 border border-[#f4f1ea]/10 bg-[#141418]">
              {units.map((u) => (
                <div key={u.id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-[#f4f1ea]">
                      <span className="font-mono text-[#c8a96e] mr-2">{u.unitNumber}</span>
                      {u.title}
                    </p>
                    <p className="text-xs text-[#d6cfc2] leading-relaxed">{u.summary}</p>
                  </div>
                  <span className="font-mono text-xs text-[#968f84] shrink-0">
                    {u.unitType} · {u.releaseDate || '—'}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Bidirectionally Linked Characters */}
        <section className="space-y-5">
          <h2 className="font-serif text-2xl font-semibold">
            关联出场人物 ({linkedCharacters.length})
          </h2>
          {linkedCharacters.length === 0 ? (
            <p className="text-sm text-[#968f84] border border-[#f4f1ea]/10 bg-[#141418] p-8">
              暂无已绑定该作品的人物版本。您可以在人物详情页或新建档案时将人物关联至此作品。
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {linkedCharacters.map(({version, role, notes}) => (
                <button
                  key={version.id}
                  type="button"
                  onClick={() => onNavigate({page: 'profile', versionId: version.id})}
                  className="group text-left border border-[#f4f1ea]/10 bg-[#141418] hover:border-[#c8a96e]/50 transition-colors cursor-pointer"
                >
                  <EditorialPortraitPlate
                    src={version.portraitUrl}
                    alt={version.displayNameZh || version.displayNameEn}
                    title={version.displayNameZh || version.displayNameEn}
                    subtitle={version.versionLabel}
                    accessionCode={version.accessionCode}
                    className="border-0 border-b border-[#f4f1ea]/10"
                  />
                  <div className="p-4 space-y-1">
                    <p className="font-serif text-lg font-semibold text-[#f4f1ea] group-hover:text-[#c8a96e]">
                      {version.displayNameZh || version.displayNameEn}
                    </p>
                    <p className="text-xs text-[#c8a96e]">{version.versionLabel}</p>
                    <p className="text-xs text-[#968f84]">{role}</p>
                    {notes && <p className="text-xs text-[#d6cfc2] line-clamp-2 pt-1">{notes}</p>}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-8 py-10 sm:py-14 space-y-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#f4f1ea]/10 pb-6">
        <div className="space-y-2">
          <p className="font-mono text-xs tracking-widest text-[#c8a96e]">WORLDS & WORKS DATABASE</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold">世界观与作品档案</h1>
          <p className="text-sm text-[#968f84]">
            以 Franchise → Universe → Continuity → Work / WorkUnit 四级体系建立可长期扩展的跨媒体作品库。
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setShowNewUniverse((p) => !p)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#f4f1ea]/20 text-sm text-[#f4f1ea] hover:border-[#c8a96e] whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            新增宇宙
          </button>
          <button
            type="button"
            onClick={() => setShowNewWork((p) => !p)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#c8a96e] text-[#0e0e10] text-sm font-semibold hover:bg-[#dec38e] whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            新增作品
          </button>
        </div>
      </div>

      {/* Inline Add Universe Form */}
      {showNewUniverse && (
        <form onSubmit={handleUniverseSubmit} className="border border-[#c8a96e]/35 bg-[#141418] p-6 space-y-4">
          <h2 className="font-serif text-2xl">新建虚构宇宙 (Universe)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="text"
              placeholder="宇宙中文名 *"
              value={uniNameZh}
              onChange={(e) => setUniNameZh(e.target.value)}
              className="bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-sm text-[#f4f1ea]"
            />
            <input
              type="text"
              placeholder="Universe English Name"
              value={uniNameEn}
              onChange={(e) => setUniNameEn(e.target.value)}
              className="bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-sm text-[#f4f1ea]"
            />
            <input
              type="text"
              placeholder="宇宙编号（如 Earth-616）"
              value={uniDesignation}
              onChange={(e) => setUniDesignation(e.target.value)}
              className="bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-sm font-mono text-[#f4f1ea]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <select
              value={uniFranchiseId}
              onChange={(e) => setUniFranchiseId(e.target.value)}
              className="bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-sm text-[#f4f1ea]"
            >
              <option value="">独立宇宙（无所属系列）</option>
              {dataset.franchises.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nameZh || f.nameEn}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="宇宙简介"
              value={uniDesc}
              onChange={(e) => setUniDesc(e.target.value)}
              className="bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-sm text-[#f4f1ea]"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setShowNewUniverse(false)} className="text-xs text-[#968f84] px-3 py-2 cursor-pointer">
              取消
            </button>
            <button type="submit" className="px-5 py-2 bg-[#c8a96e] text-[#0e0e10] text-xs font-semibold cursor-pointer">
              保存宇宙
            </button>
          </div>
        </form>
      )}

      {/* Inline Add Work Form */}
      {showNewWork && (
        <form onSubmit={handleWorkSubmit} className="border border-[#c8a96e]/35 bg-[#141418] p-6 space-y-4">
          <h2 className="font-serif text-2xl">新建作品档案 (Work)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="text"
              placeholder="作品中文名 *"
              value={workTitleZh}
              onChange={(e) => setWorkTitleZh(e.target.value)}
              className="bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-sm text-[#f4f1ea]"
            />
            <input
              type="text"
              placeholder="Original / English Title"
              value={workTitleEn}
              onChange={(e) => setWorkTitleEn(e.target.value)}
              className="bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-sm text-[#f4f1ea]"
            />
            <input
              type="text"
              placeholder="发行年份（如 2024）"
              value={releaseYear}
              onChange={(e) => setReleaseYear(e.target.value)}
              className="bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-sm font-mono text-[#f4f1ea]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <select
              value={workType}
              onChange={(e) => setWorkType(e.target.value)}
              className="bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-sm text-[#f4f1ea]"
            >
              {WORK_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              value={workFranchiseId}
              onChange={(e) => setWorkFranchiseId(e.target.value)}
              className="bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-sm text-[#f4f1ea]"
            >
              <option value="">独立系列</option>
              {dataset.franchises.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nameZh || f.nameEn}
                </option>
              ))}
            </select>
            <select
              value={workUniverseId}
              onChange={(e) => setWorkUniverseId(e.target.value)}
              className="bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-sm text-[#f4f1ea]"
            >
              <option value="">未指定宇宙</option>
              {dataset.universes.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nameZh || u.nameEn}
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={3}
            placeholder="作品梗概…"
            value={workSynopsis}
            onChange={(e) => setWorkSynopsis(e.target.value)}
            className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 p-3 text-sm text-[#f4f1ea]"
          />
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setShowNewWork(false)} className="text-xs text-[#968f84] px-3 py-2 cursor-pointer">
              取消
            </button>
            <button type="submit" className="px-5 py-2 bg-[#c8a96e] text-[#0e0e10] text-xs font-semibold cursor-pointer">
              保存作品
            </button>
          </div>
        </form>
      )}

      {/* Universes Strip */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-semibold">宇宙与连续性 ({dataset.universes.length})</h2>
          {activeUniverseFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setActiveUniverseFilter('all')}
              className="text-xs text-[#c8a96e] cursor-pointer"
            >
              查看全部宇宙作品
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {dataset.universes.map((u) => {
            const isSelected = activeUniverseFilter === u.id;
            const worksCount = dataset.works.filter((w) => w.universeId === u.id).length;
            const versCount = dataset.characterVersions.filter((v) => v.universeId === u.id).length;
            return (
              <button
                key={u.id}
                type="button"
                onClick={() => setActiveUniverseFilter(isSelected ? 'all' : u.id)}
                className={`text-left p-5 border transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#c8a96e] bg-[#1b1a1f]'
                    : 'border-[#f4f1ea]/10 bg-[#141418] hover:border-[#f4f1ea]/25'
                }`}
              >
                <p className="font-mono text-xs text-[#c8a96e]">{u.designation || 'UNIVERSE'}</p>
                <h3 className="font-serif text-xl font-semibold mt-1">{u.nameZh || u.nameEn}</h3>
                <p className="text-xs text-[#968f84] mt-1 line-clamp-2">{u.description}</p>
                <p className="font-mono text-xs text-[#968f84] mt-4 pt-3 border-t border-[#f4f1ea]/10 tabular-nums">
                  {worksCount} 部作品 · {versCount} 个版本
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Works Catalog */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="font-serif text-2xl font-semibold">收录作品目录 ({filteredWorks.length})</h2>
          <div className="flex flex-wrap gap-2">
            {['all', 'Film', 'TV Series', 'Animation', 'Comic Series', 'Video Game', 'Novel'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setActiveTypeFilter(t)}
                className={`px-3 py-1.5 text-xs border transition-colors whitespace-nowrap cursor-pointer ${
                  activeTypeFilter === t
                    ? 'border-[#c8a96e] bg-[#c8a96e]/15 text-[#f4f1ea]'
                    : 'border-[#f4f1ea]/15 text-[#968f84] hover:text-[#f4f1ea]'
                }`}
              >
                {t === 'all' ? '全部体裁' : t}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-[#f4f1ea]/10 border border-[#f4f1ea]/10 bg-[#141418]">
          {filteredWorks.length === 0 ? (
            <p className="p-8 text-sm text-[#968f84] text-center">该筛选条件下暂无作品记录。</p>
          ) : (
            filteredWorks.map((work) => {
              const uni = dataset.universes.find((u) => u.id === work.universeId);
              const linkedCount = getCharactersInWork(dataset, work.id).length;
              return (
                <button
                  key={work.id}
                  type="button"
                  onClick={() => onNavigate({page: 'worlds', selectedWorkId: work.id})}
                  className="w-full text-left p-6 hover:bg-[#1a1a20] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#968f84]">
                      <span className="font-mono text-[#c8a96e]">{work.workType}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">{work.releaseYear || '年份待补充'}</span>
                      {uni && (
                        <>
                          <span>·</span>
                          <span>{uni.nameZh || uni.nameEn}</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-serif text-2xl font-semibold text-[#f4f1ea]">
                      {work.titleZh || work.titleEn}
                      {work.titleEn && work.titleZh && (
                        <span className="text-base font-normal text-[#968f84] ml-2">{work.titleEn}</span>
                      )}
                    </h3>
                    <p className="text-xs text-[#d6cfc2] line-clamp-2 max-w-3xl">{work.synopsis}</p>
                  </div>
                  <div className="font-mono text-xs text-[#c8a96e] shrink-0 tabular-nums">
                    关联 {linkedCount} 位人物 →
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>
    </main>
  );
};
