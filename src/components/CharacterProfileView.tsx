import React, {useMemo, useState} from 'react';
import {
  ArrowLeft,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Edit3,
  ExternalLink,
  Heart,
  Image as ImageIcon,
  Plus,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import {
  type ActiveRoute,
  type ArchiveDataset,
  type CharacterVersion,
  type EvidenceLevel,
  type MediaCategory,
  SECTION_DEFINITIONS,
  type SectionKey,
  type SectionStatus,
  type UserNoteRecord,
} from '../types/archive';
import {
  getBidirectionalRelationships,
  getVersionsForCharacter,
  isSafeHttpOrAssetUrl,
} from '../utils/archiveEngine';
import {EditorialPortraitPlate} from './EditorialPortraitPlate';
import type {LightboxImageItem} from './LightboxModal';

interface CharacterProfileViewProps {
  dataset: ArchiveDataset;
  versionId: string;
  onNavigate: (route: ActiveRoute) => void;
  onOpenEditModal: (version: CharacterVersion) => void;
  onOpenAddSiblingVersion: (characterId: string) => void;
  onDeleteVersion: (version: CharacterVersion) => Promise<void>;
  onSaveSection: (
    version: CharacterVersion,
    sectionKey: SectionKey,
    content: string,
    status: SectionStatus,
    evidenceLevel: EvidenceLevel,
    verificationNote: string,
  ) => Promise<void>;
  onSaveUserNote: (versionId: string, patch: Partial<UserNoteRecord>) => Promise<void>;
  onToggleCollectionMembership: (collectionId: string, versionId: string) => Promise<void>;
  onAddMediaAsset: (payload: {
    versionId: string;
    workId: string;
    category: MediaCategory;
    url: string;
    title: string;
    caption: string;
    sourceAttribution: string;
    copyrightNotice: string;
  }) => Promise<void>;
  onDeleteMediaAsset: (assetId: string) => Promise<void>;
  onAddQuickRecord: (
    kind: 'ability' | 'equipment' | 'relationship' | 'timeline',
    versionId: string,
    fields: Record<string, string>,
  ) => Promise<void>;
  onOpenLightbox: (item: LightboxImageItem) => void;
}

const STATUS_LABEL: Record<SectionStatus, string> = {
  verified: '已核实',
  partial: '部分整理',
  unverified: '待核实',
  missing: '待补充',
};

const EVIDENCE_LABEL: Record<EvidenceLevel, string> = {
  official: '官方设定',
  primary_work: '原作直接呈现',
  community: '二手 / 社区参考',
  interpretation: '分析解读',
};

const SOURCE_TYPE_LABEL: Record<string, string> = {
  official: '官方资料',
  primary_work: '原作正片 / 原著',
  creator_interview: '主创访谈',
  wiki_community: '社区 Wiki 交叉参考',
  secondary_analysis: '二手资料',
};

const MEDIA_CATEGORY_LABEL: Record<MediaCategory, string> = {
  portrait: '角色肖像',
  still: '作品剧照',
  costume: '服装造型',
  era: '时期外貌',
  user_upload: '私人收藏图',
};

export const CharacterProfileView: React.FC<CharacterProfileViewProps> = ({
  dataset,
  versionId,
  onNavigate,
  onOpenEditModal,
  onOpenAddSiblingVersion,
  onDeleteVersion,
  onSaveSection,
  onSaveUserNote,
  onToggleCollectionMembership,
  onAddMediaAsset,
  onDeleteMediaAsset,
  onAddQuickRecord,
  onOpenLightbox,
}) => {
  const version = dataset.characterVersions.find((v) => v.id === versionId);
  const [activeTab, setActiveTab] = useState<'encyclopedia' | 'gallery' | 'private'>('encyclopedia');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [editingSectionKey, setEditingSectionKey] = useState<SectionKey | null>(null);
  const [sectionDraftText, setSectionDraftText] = useState('');
  const [sectionDraftStatus, setSectionDraftStatus] = useState<SectionStatus>('verified');
  const [sectionDraftEvidence, setSectionDraftEvidence] = useState<EvidenceLevel>('primary_work');
  const [sectionDraftNote, setSectionDraftNote] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Gallery state
  const [galleryFilter, setGalleryFilter] = useState<'all' | MediaCategory>('all');
  const [showAddMedia, setShowAddMedia] = useState(false);
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaTitle, setMediaTitle] = useState('');
  const [mediaCategory, setMediaCategory] = useState<MediaCategory>('still');
  const [mediaCaption, setMediaCaption] = useState('');
  const [mediaSourceAttr, setMediaSourceAttr] = useState('');
  const [mediaCopyright, setMediaCopyright] = useState('');
  const [mediaError, setMediaError] = useState<string | null>(null);

  // Quick structured record add state
  const [quickKind, setQuickKind] = useState<'ability' | 'equipment' | 'relationship' | 'timeline' | null>(null);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickSub, setQuickSub] = useState('');
  const [quickDesc, setQuickDesc] = useState('');

  // Private note local form state
  const existingNote = useMemo(
    () => dataset.userNotes.find((n) => n.versionId === versionId),
    [dataset.userNotes, versionId],
  );
  const [noteDraft, setNoteDraft] = useState(existingNote?.notes || '');
  const [mottoDraft, setMottoDraft] = useState(existingNote?.cardMotto || '');
  const [tagsDraft, setTagsDraft] = useState((existingNote?.personalTags || []).join(', '));
  const [ratingDraft, setRatingDraft] = useState<number>(existingNote?.rating || 0);
  const [noteSavedFeedback, setNoteSavedFeedback] = useState<string | null>(null);

  // Sync local draft when switching versionId
  React.useEffect(() => {
    setNoteDraft(existingNote?.notes || '');
    setMottoDraft(existingNote?.cardMotto || '');
    setTagsDraft((existingNote?.personalTags || []).join(', '));
    setRatingDraft(existingNote?.rating || 0);
    setConfirmDelete(false);
    setEditingSectionKey(null);
    setNoteSavedFeedback(null);
  }, [versionId, existingNote?.id]);

  if (!version) {
    return (
      <main className="max-w-4xl mx-auto px-4 sm:px-8 py-20 text-center space-y-5">
        <h1 className="font-serif text-3xl">未找到该人物版本档案</h1>
        <p className="text-sm text-[#968f84]">该档案可能已被删除，或当前会话中尚未加载。</p>
        <button
          type="button"
          onClick={() => onNavigate({page: 'characters'})}
          className="px-5 py-2.5 bg-[#c8a96e] text-[#0e0e10] text-sm font-semibold cursor-pointer"
        >
          返回人物百科
        </button>
      </main>
    );
  }

  const identity = dataset.characters.find((c) => c.id === version.characterId);
  const siblingVersions = getVersionsForCharacter(dataset, version.characterId);
  const franchise = dataset.franchises.find((f) => f.id === version.franchiseId);
  const universe = dataset.universes.find((u) => u.id === version.universeId);
  const continuity = dataset.continuities.find((c) => c.id === version.continuityId);
  const firstWork = dataset.works.find((w) => w.id === version.firstAppearanceWorkId);

  const aliases = dataset.aliases.filter(
    (a) => a.versionId === version.id || (a.characterId === version.characterId && !a.versionId),
  );
  const abilities = dataset.abilities.filter((a) => a.versionId === version.id);
  const equipment = dataset.equipment.filter((e) => e.versionId === version.id);
  const relationships = getBidirectionalRelationships(dataset, version.id);
  const timeline = dataset.timelineEvents
    .filter((t) => t.versionId === version.id)
    .sort((a, b) => a.orderIndex - b.orderIndex);
  const appearances = dataset.appearances.filter((ap) => ap.versionId === version.id);
  const workMap = new Map(dataset.works.map((w) => [w.id, w]));
  const performerMap = new Map(dataset.performers.map((p) => [p.id, p]));
  const orgs = version.organizationIds
    .map((id) => dataset.organizations.find((o) => o.id === id))
    .filter((o): o is NonNullable<typeof o> => Boolean(o));
  const species = version.speciesIds
    .map((id) => dataset.species.find((s) => s.id === id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));
  const creators = version.creatorIds
    .map((id) => dataset.creators.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));
  const performers = version.performerIds
    .map((id) => dataset.performers.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const sources = version.sourceIds
    .map((id) => dataset.sources.find((s) => s.id === id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));
  const mediaAssets = dataset.mediaAssets.filter((m) => m.versionId === version.id);
  const filteredMedia =
    galleryFilter === 'all' ? mediaAssets : mediaAssets.filter((m) => m.category === galleryFilter);

  const toggleSection = (key: SectionKey) => {
    setCollapsed((prev) => ({...prev, [key]: !prev[key]}));
  };

  const beginEditSection = (key: SectionKey) => {
    const current = version.sections[key];
    setEditingSectionKey(key);
    setSectionDraftText(current?.content || '');
    setSectionDraftStatus(current?.status === 'missing' ? 'partial' : current?.status || 'partial');
    setSectionDraftEvidence(current?.evidenceLevel || 'primary_work');
    setSectionDraftNote(current?.verificationNote || '');
    setCollapsed((prev) => ({...prev, [key]: false}));
  };

  const handleSaveSectionSubmit = async (key: SectionKey) => {
    await onSaveSection(
      version,
      key,
      sectionDraftText.trim(),
      sectionDraftText.trim() ? sectionDraftStatus : 'missing',
      sectionDraftEvidence,
      sectionDraftNote.trim(),
    );
    setEditingSectionKey(null);
  };

  const handleAddMediaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMediaError(null);
    if (!mediaUrl.trim() || !isSafeHttpOrAssetUrl(mediaUrl.trim())) {
      setMediaError('请输入有效的 http/https 图片链接。');
      return;
    }
    if (!mediaTitle.trim()) {
      setMediaError('请填写图片标题。');
      return;
    }
    await onAddMediaAsset({
      versionId: version.id,
      workId: firstWork?.id || '',
      category: mediaCategory,
      url: mediaUrl.trim(),
      title: mediaTitle.trim(),
      caption: mediaCaption.trim(),
      sourceAttribution: mediaSourceAttr.trim() || '用户手动收录',
      copyrightNotice: mediaCopyright.trim() || '版权归原著作权方所有，仅用于个人档案馆参考',
    });
    setMediaUrl('');
    setMediaTitle('');
    setMediaCaption('');
    setMediaSourceAttr('');
    setMediaCopyright('');
    setShowAddMedia(false);
  };

  const handleQuickAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickKind || !quickTitle.trim()) return;
    await onAddQuickRecord(quickKind, version.id, {
      title: quickTitle.trim(),
      sub: quickSub.trim(),
      description: quickDesc.trim(),
    });
    setQuickKind(null);
    setQuickTitle('');
    setQuickSub('');
    setQuickDesc('');
  };

  const handleSavePrivateFolio = async (e: React.FormEvent) => {
    e.preventDefault();
    const tags = tagsDraft
      .split(/[,，]/)
      .map((t) => t.trim())
      .filter(Boolean);
    await onSaveUserNote(version.id, {
      isFavorite: existingNote?.isFavorite ?? false,
      isSaved: true,
      rating: ratingDraft,
      personalTags: tags,
      notes: noteDraft,
      cardMotto: mottoDraft,
    });
    setNoteSavedFeedback('私人收藏笔记已独立保存（不会影响公共百科档案）。');
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-12">
      {/* Breadcrumb Back Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-[#968f84]">
        <button
          type="button"
          onClick={() => onNavigate({page: 'characters'})}
          className="inline-flex items-center gap-1.5 hover:text-[#f4f1ea] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          返回人物百科名录
        </button>

        <div className="flex items-center gap-3 font-mono">
          <span>{version.accessionCode}</span>
          {version.isSample && <span className="text-[#c8a96e]">· 示例人物档案（可删除）</span>}
        </div>
      </div>

      {/* Monumental Museum Character Profile Header */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start border-b border-[#f4f1ea]/10 pb-12">
        <div className="lg:col-span-4 space-y-3">
          <EditorialPortraitPlate
            src={version.portraitUrl}
            alt={`${version.displayNameZh} (${version.versionLabel})`}
            title={version.displayNameZh || version.displayNameEn}
            subtitle={version.versionLabel}
            accessionCode={version.accessionCode}
            onZoom={
              version.portraitUrl
                ? () =>
                    onOpenLightbox({
                      url: version.portraitUrl,
                      title: `${version.displayNameZh || version.displayNameEn} — ${version.versionLabel}`,
                      caption: version.portraitCaption || `${version.displayNameEn} 官方/馆藏肖像`,
                      category: '角色肖像',
                    })
                : undefined
            }
          />
          {version.portraitCaption && (
            <p className="font-serif italic text-xs text-[#968f84] leading-relaxed">
              Fig. 01 — {version.portraitCaption}
            </p>
          )}
        </div>

        <div className="lg:col-span-8 space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-mono tracking-[0.18em] text-[#c8a96e]">
              {[franchise?.nameEn || franchise?.nameZh, universe?.designation || universe?.nameEn, version.primaryMedium]
                .filter(Boolean)
                .join(' / ')}
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#f4f1ea] leading-tight">
              {version.displayNameZh || version.displayNameEn}
            </h1>
            <p className="font-serif text-xl text-[#d6cfc2]">
              {version.displayNameEn}
              {version.originalName && version.originalName !== version.displayNameEn && (
                <span className="text-[#968f84]"> · 原名 {version.originalName}</span>
              )}
            </p>
          </div>

          {/* Core Archival Metadata Definition Grid */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 border-t border-b border-[#f4f1ea]/10 py-5 text-sm">
            <div>
              <dt className="text-xs text-[#968f84]">当前人物版本 (Character Version)</dt>
              <dd className="text-[#c8a96e] font-medium mt-0.5">{version.versionLabel}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#968f84]">所属宇宙与连续性</dt>
              <dd className="text-[#f4f1ea] mt-0.5">
                {universe ? (
                  <button
                    type="button"
                    onClick={() => onNavigate({page: 'worlds', selectedUniverseId: universe.id})}
                    className="hover:text-[#c8a96e] underline-offset-4 hover:underline text-left cursor-pointer"
                  >
                    {universe.nameZh || universe.nameEn}
                    {continuity ? ` · ${continuity.name}` : ''}
                  </button>
                ) : (
                  '待补充'
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#968f84]">首次登场作品</dt>
              <dd className="text-[#f4f1ea] mt-0.5">
                {firstWork ? (
                  <button
                    type="button"
                    onClick={() => onNavigate({page: 'worlds', selectedWorkId: firstWork.id})}
                    className="hover:text-[#c8a96e] underline-offset-4 hover:underline text-left cursor-pointer"
                  >
                    {firstWork.titleZh || firstWork.titleEn} ({firstWork.releaseYear || '—'})
                  </button>
                ) : (
                  '待补充'
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#968f84]">已知别名 / 称号</dt>
              <dd className="text-[#d6cfc2] mt-0.5">
                {aliases.length > 0
                  ? aliases.map((a) => a.name).join(' · ')
                  : identity?.mantleOrTitle || '待补充'}
              </dd>
            </div>
          </dl>

          {/* Version Management Switcher Bar */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-mono tracking-wider text-[#968f84]">
                VERSION CONTINUITY SWITCHER · 同人物身份的不同版本（剧情与设定独立隔离）
              </p>
              <button
                type="button"
                onClick={() => onOpenAddSiblingVersion(version.characterId)}
                className="text-xs text-[#c8a96e] hover:text-[#dec38e] whitespace-nowrap cursor-pointer"
              >
                + 新增同人物版本
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {siblingVersions.map((sib) => {
                const isCurrent = sib.id === version.id;
                return (
                  <button
                    key={sib.id}
                    type="button"
                    onClick={() => onNavigate({page: 'profile', versionId: sib.id})}
                    aria-current={isCurrent ? 'true' : undefined}
                    className={`px-3.5 py-2 text-xs transition-colors border whitespace-nowrap cursor-pointer ${
                      isCurrent
                        ? 'border-[#c8a96e] bg-[#c8a96e]/15 text-[#f4f1ea] font-medium'
                        : 'border-[#f4f1ea]/15 text-[#968f84] hover:text-[#f4f1ea] hover:border-[#f4f1ea]/30'
                    }`}
                  >
                    {sib.versionLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() =>
                onSaveUserNote(version.id, {
                  isFavorite: !(existingNote?.isFavorite ?? false),
                  isSaved: true,
                })
              }
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm border transition-colors whitespace-nowrap cursor-pointer ${
                existingNote?.isFavorite
                  ? 'border-[#c8a96e] bg-[#c8a96e] text-[#0e0e10] font-semibold'
                  : 'border-[#f4f1ea]/20 text-[#f4f1ea] hover:border-[#c8a96e]'
              }`}
            >
              <Heart className={`w-4 h-4 ${existingNote?.isFavorite ? 'fill-[#0e0e10]' : ''}`} />
              {existingNote?.isFavorite ? '已设为最爱' : '加入最爱'}
            </button>

            <button
              type="button"
              onClick={() =>
                onSaveUserNote(version.id, {
                  isSaved: !(existingNote?.isSaved ?? false),
                })
              }
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm border transition-colors whitespace-nowrap cursor-pointer ${
                existingNote?.isSaved
                  ? 'border-[#c8a96e]/60 text-[#c8a96e]'
                  : 'border-[#f4f1ea]/20 text-[#f4f1ea] hover:border-[#c8a96e]'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${existingNote?.isSaved ? 'fill-[#c8a96e]' : ''}`} />
              {existingNote?.isSaved ? '已收入收藏馆' : '收藏角色'}
            </button>

            <button
              type="button"
              onClick={() => onOpenEditModal(version)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm border border-[#f4f1ea]/20 text-[#f4f1ea] hover:border-[#c8a96e] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Edit3 className="w-4 h-4" />
              编辑档案
            </button>

            <button
              type="button"
              onClick={() =>
                onNavigate({
                  page: 'research',
                  presetVersionId: version.id,
                  presetQuery: `${version.displayNameEn || version.displayNameZh} (${version.versionLabel})`,
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm bg-[#1e1e24] border border-[#c8a96e]/40 text-[#c8a96e] hover:bg-[#c8a96e] hover:text-[#0e0e10] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              AI 研究并补全
            </button>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                aria-label={`删除 ${version.displayNameZh || version.displayNameEn} ${version.versionLabel}`}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs text-[#968f84] hover:text-red-400 transition-colors ml-auto cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                删除该版本
              </button>
            ) : (
              <div className="flex items-center gap-2 ml-auto border border-red-500/40 bg-red-950/30 px-3 py-1.5 text-xs">
                <span className="text-red-200">确认永久删除？</span>
                <button
                  type="button"
                  onClick={async () => {
                    await onDeleteVersion(version);
                    onNavigate({page: 'characters'});
                  }}
                  className="text-red-300 font-semibold hover:text-red-200 cursor-pointer"
                >
                  确认删除
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="text-[#968f84] hover:text-[#f4f1ea] cursor-pointer"
                >
                  取消
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Profile Workspace Tabs */}
      <div role="tablist" aria-label="人物详情分区" className="flex items-center gap-6 border-b border-[#f4f1ea]/10">
        {[
          {key: 'encyclopedia' as const, label: '百科全书（14 卷）'},
          {key: 'gallery' as const, label: `图片画廊 (${mediaAssets.length})`},
          {key: 'private' as const, label: '私人收藏册与笔记'},
        ].map((tab) => (
          <button
            key={tab.key}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`pb-3.5 text-sm transition-colors border-b-2 whitespace-nowrap cursor-pointer ${
              activeTab === tab.key
                ? 'border-[#c8a96e] text-[#f4f1ea] font-medium'
                : 'border-transparent text-[#968f84] hover:text-[#f4f1ea]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: 14-Chapter Encyclopedia with Sticky TOC */}
      {activeTab === 'encyclopedia' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Sticky Table of Contents */}
          <aside className="lg:col-span-3 lg:sticky lg:top-24 space-y-5 border border-[#f4f1ea]/10 bg-[#141418] p-5">
            <div className="flex items-center justify-between border-b border-[#f4f1ea]/10 pb-3">
              <p className="text-xs font-mono tracking-widest text-[#c8a96e]">TABLE OF CONTENTS</p>
              <button
                type="button"
                onClick={() => {
                  const anyOpen = SECTION_DEFINITIONS.some((d) => !collapsed[d.key]);
                  const next: Record<string, boolean> = {};
                  for (const d of SECTION_DEFINITIONS) next[d.key] = anyOpen;
                  setCollapsed(next);
                }}
                className="text-[11px] text-[#968f84] hover:text-[#f4f1ea] cursor-pointer"
              >
                全部折叠/展开
              </button>
            </div>
            <nav aria-label="人物章节目录" className="space-y-1">
              {SECTION_DEFINITIONS.map((def) => {
                const sec = version.sections[def.key];
                const hasProse = Boolean(sec && sec.content.trim() && sec.status !== 'missing');
                const hasStructured =
                  (def.key === 'powers' && abilities.length > 0) ||
                  (def.key === 'equipment' && equipment.length > 0) ||
                  (def.key === 'relationships' && relationships.length > 0) ||
                  (def.key === 'timeline' && timeline.length > 0) ||
                  (def.key === 'appearances' && appearances.length > 0) ||
                  (def.key === 'sources' && sources.length > 0);
                const isMissing = !hasProse && !hasStructured;
                return (
                  <a
                    key={def.key}
                    href={`#section-${def.key}`}
                    onClick={() => setCollapsed((prev) => ({...prev, [def.key]: false}))}
                    className="flex items-center justify-between py-1.5 text-xs text-[#d6cfc2] hover:text-[#c8a96e] transition-colors"
                  >
                    <span className="truncate">
                      <span className="font-mono text-[#968f84] mr-2">{def.number}</span>
                      {def.labelZh}
                    </span>
                    <span className={`font-mono text-[10px] shrink-0 ${isMissing ? 'text-[#6c6760]' : 'text-[#c8a96e]'}`}>
                      {isMissing ? '待补充' : '已录'}
                    </span>
                  </a>
                );
              })}
            </nav>
          </aside>

          {/* 14 Collapsible Chapters */}
          <div className="lg:col-span-9 space-y-6">
            {SECTION_DEFINITIONS.map((def) => {
              const sec = version.sections[def.key] || {
                content: '',
                status: 'missing' as SectionStatus,
                evidenceLevel: 'primary_work' as EvidenceLevel,
                verificationNote: '待补充可靠资料',
              };
              const isCollapsed = Boolean(collapsed[def.key]);
              const isEditing = editingSectionKey === def.key;
              const isManuallyEdited = version.manuallyEditedSections.includes(def.key);
              const hasProse = Boolean(sec.content.trim() && sec.status !== 'missing');
              const hasStructured =
                (def.key === 'powers' && abilities.length > 0) ||
                (def.key === 'equipment' && equipment.length > 0) ||
                (def.key === 'relationships' && relationships.length > 0) ||
                (def.key === 'timeline' && timeline.length > 0) ||
                (def.key === 'appearances' && appearances.length > 0) ||
                (def.key === 'sources' && sources.length > 0);
              const isMissing = !hasProse && !hasStructured;
              const effectiveStatus: SectionStatus = hasProse
                ? sec.status
                : hasStructured
                  ? 'partial'
                  : 'missing';

              return (
                <section
                  key={def.key}
                  id={`section-${def.key}`}
                  className="scroll-mt-24 border border-[#f4f1ea]/10 bg-[#141418]"
                >
                  <div className="px-6 py-4 flex items-center justify-between gap-4 border-b border-[#f4f1ea]/10">
                    <button
                      type="button"
                      onClick={() => toggleSection(def.key)}
                      aria-expanded={!isCollapsed}
                      className="flex items-baseline gap-3 text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <span className="font-mono text-xs text-[#c8a96e] shrink-0">{def.number}</span>
                      <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#f4f1ea] truncate">
                        {def.labelEn} · {def.labelZh}
                      </h2>
                    </button>

                    <div className="flex items-center gap-3 shrink-0 text-xs">
                      <span className={isMissing ? 'text-[#7c766d]' : 'text-[#c8a96e]'}>
                        {STATUS_LABEL[effectiveStatus]}
                      </span>
                      {!isMissing && (
                        <span className="hidden sm:inline text-[#968f84]">
                          · {EVIDENCE_LABEL[sec.evidenceLevel]}
                        </span>
                      )}
                      {isManuallyEdited && (
                        <span className="hidden md:inline text-[#d6cfc2]">· 手动修订保护</span>
                      )}
                      <button
                        type="button"
                        onClick={() => beginEditSection(def.key)}
                        aria-label={`编辑 ${def.labelZh}`}
                        className="text-[#968f84] hover:text-[#c8a96e] transition-colors cursor-pointer"
                      >
                        编辑
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSection(def.key)}
                        aria-label={isCollapsed ? `展开 ${def.labelZh}` : `收起 ${def.labelZh}`}
                        className="p-1 text-[#968f84] hover:text-[#f4f1ea] cursor-pointer"
                      >
                        {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {!isCollapsed && (
                    <div className="p-6 space-y-5">
                      {isEditing ? (
                        <div className="space-y-4">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs text-[#968f84] mb-1">核实状态</label>
                              <select
                                value={sectionDraftStatus}
                                onChange={(e) => setSectionDraftStatus(e.target.value as SectionStatus)}
                                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-xs text-[#f4f1ea]"
                              >
                                <option value="verified">已核实</option>
                                <option value="partial">部分整理</option>
                                <option value="unverified">待核实</option>
                                <option value="missing">待补充</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-xs text-[#968f84] mb-1">依据层级</label>
                              <select
                                value={sectionDraftEvidence}
                                onChange={(e) => setSectionDraftEvidence(e.target.value as EvidenceLevel)}
                                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-xs text-[#f4f1ea]"
                              >
                                <option value="official">官方设定</option>
                                <option value="primary_work">原作直接呈现</option>
                                <option value="community">二手 / 社区参考</option>
                                <option value="interpretation">分析解读</option>
                              </select>
                            </div>
                          </div>

                          <textarea
                            rows={6}
                            value={sectionDraftText}
                            onChange={(e) => setSectionDraftText(e.target.value)}
                            placeholder={`撰写 ${def.labelZh}（保存后将自动加入手动编辑保护，避免被 AI 覆盖）`}
                            className="w-full bg-[#0e0e10] border border-[#f4f1ea]/20 focus:border-[#c8a96e] focus:outline-none p-3.5 text-sm text-[#f4f1ea] leading-relaxed"
                          />

                          <input
                            type="text"
                            value={sectionDraftNote}
                            onChange={(e) => setSectionDraftNote(e.target.value)}
                            placeholder="核实备注或待补全说明（可选）"
                            className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-xs text-[#f4f1ea]"
                          />

                          <div className="flex items-center justify-end gap-3">
                            <button
                              type="button"
                              onClick={() => setEditingSectionKey(null)}
                              className="px-4 py-2 text-xs text-[#968f84] hover:text-[#f4f1ea] cursor-pointer"
                            >
                              取消
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveSectionSubmit(def.key)}
                              className="px-5 py-2 bg-[#c8a96e] text-[#0e0e10] text-xs font-semibold hover:bg-[#dec38e] cursor-pointer"
                            >
                              保存本章节
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {isMissing ? (
                            <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-[#968f84]">
                              <p>
                                本栏目目前标记为 <span className="text-[#f4f1ea]">待补充</span>（{sec.verificationNote || '暂无可靠来源记录，不作编造'}）。
                              </p>
                              <button
                                type="button"
                                onClick={() => beginEditSection(def.key)}
                                className="text-xs text-[#c8a96e] hover:text-[#dec38e] whitespace-nowrap cursor-pointer"
                              >
                                手动补充资料
                              </button>
                            </div>
                          ) : hasProse ? (
                            <div
                              className={`archive-prose whitespace-pre-line text-[15px] ${
                                def.key === 'overview' ? 'archive-dropcap' : ''
                              }`}
                            >
                              {sec.content}
                            </div>
                          ) : null}
                          {sec.verificationNote && hasProse && (
                            <p className="text-xs text-[#968f84] pt-1">考据备注：{sec.verificationNote}</p>
                          )}
                        </>
                      )}

                      {/* Structured Relational Sub-Blocks per Chapter */}
                      {def.key === 'identity' && (
                        <div className="border-t border-[#f4f1ea]/10 pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                          <div>
                            <p className="text-[#968f84] mb-1">物种分类</p>
                            <p className="text-[#f4f1ea]">
                              {species.length > 0 ? species.map((s) => `${s.nameZh} (${s.nameEn})`).join(' · ') : '待补充'}
                            </p>
                          </div>
                          <div>
                            <p className="text-[#968f84] mb-1">所属组织 / 阵营</p>
                            <p className="text-[#f4f1ea]">
                              {orgs.length > 0 ? orgs.map((o) => `${o.nameZh} (${o.nameEn})`).join(' · ') : '待补充'}
                            </p>
                          </div>
                          <div>
                            <p className="text-[#968f84] mb-1">创作者 (Creators)</p>
                            <p className="text-[#f4f1ea]">
                              {creators.length > 0 ? creators.map((c) => `${c.name} · ${c.role}`).join(' / ') : '待补充'}
                            </p>
                          </div>
                          <div>
                            <p className="text-[#968f84] mb-1">饰演 / 配音 (Performers)</p>
                            <p className="text-[#f4f1ea]">
                              {performers.length > 0 ? performers.map((p) => `${p.name} (${p.medium})`).join(' / ') : '待补充'}
                            </p>
                          </div>
                        </div>
                      )}

                      {def.key === 'powers' && (
                        <div className="border-t border-[#f4f1ea]/10 pt-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-mono text-[#968f84]">STRUCTURED ABILITIES ({abilities.length})</p>
                            <button
                              type="button"
                              onClick={() => setQuickKind('ability')}
                              className="text-xs text-[#c8a96e] hover:text-[#dec38e] cursor-pointer"
                            >
                              + 添加能力词条
                            </button>
                          </div>
                          {abilities.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {abilities.map((ab) => (
                                <div key={ab.id} className="border border-[#f4f1ea]/10 bg-[#0e0e10] p-4 space-y-1">
                                  <p className="text-sm font-medium text-[#f4f1ea]">
                                    {ab.name}
                                    {ab.category && <span className="text-xs text-[#c8a96e] ml-2">· {ab.category}</span>}
                                  </p>
                                  <p className="text-xs text-[#d6cfc2] leading-relaxed">{ab.description}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {def.key === 'equipment' && (
                        <div className="border-t border-[#f4f1ea]/10 pt-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-mono text-[#968f84]">WEAPONS & ARTIFACTS ({equipment.length})</p>
                            <button
                              type="button"
                              onClick={() => setQuickKind('equipment')}
                              className="text-xs text-[#c8a96e] hover:text-[#dec38e] cursor-pointer"
                            >
                              + 添加装备词条
                            </button>
                          </div>
                          {equipment.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {equipment.map((eq) => (
                                <div key={eq.id} className="border border-[#f4f1ea]/10 bg-[#0e0e10] p-4 space-y-1">
                                  <p className="text-sm font-medium text-[#f4f1ea]">
                                    {eq.name}
                                    {eq.category && <span className="text-xs text-[#c8a96e] ml-2">· {eq.category}</span>}
                                  </p>
                                  <p className="text-xs text-[#d6cfc2] leading-relaxed">{eq.description}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {def.key === 'relationships' && (
                        <div className="border-t border-[#f4f1ea]/10 pt-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-mono text-[#968f84]">BIDIRECTIONAL LINKS ({relationships.length})</p>
                            <button
                              type="button"
                              onClick={() => setQuickKind('relationship')}
                              className="text-xs text-[#c8a96e] hover:text-[#dec38e] cursor-pointer"
                            >
                              + 添加人物关系
                            </button>
                          </div>
                          {relationships.length > 0 && (
                            <div className="divide-y divide-[#f4f1ea]/10 border border-[#f4f1ea]/10 bg-[#0e0e10]">
                              {relationships.map(({relationship, linkedVersion, otherName}) => (
                                <div key={relationship.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                                  <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-2 text-sm">
                                      {linkedVersion ? (
                                        <button
                                          type="button"
                                          onClick={() => onNavigate({page: 'profile', versionId: linkedVersion.id})}
                                          className="font-medium text-[#c8a96e] hover:underline cursor-pointer"
                                        >
                                          {otherName}
                                        </button>
                                      ) : (
                                        <span className="font-medium text-[#f4f1ea]">{otherName}</span>
                                      )}
                                      <span className="text-xs text-[#968f84]">· {relationship.relationType}</span>
                                    </div>
                                    <p className="text-xs text-[#d6cfc2] leading-relaxed">{relationship.description}</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {def.key === 'timeline' && (
                        <div className="border-t border-[#f4f1ea]/10 pt-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-mono text-[#968f84]">CHRONOLOGICAL EVENTS ({timeline.length})</p>
                            <button
                              type="button"
                              onClick={() => setQuickKind('timeline')}
                              className="text-xs text-[#c8a96e] hover:text-[#dec38e] cursor-pointer"
                            >
                              + 添加时间线节点
                            </button>
                          </div>
                          {timeline.length > 0 && (
                            <ol className="divide-y divide-[#f4f1ea]/10 border border-[#f4f1ea]/10 bg-[#0e0e10]">
                              {timeline.map((ev) => (
                                <li key={ev.id} className="p-4 grid grid-cols-1 sm:grid-cols-12 gap-2">
                                  <span className="sm:col-span-3 font-mono text-xs text-[#c8a96e] tabular-nums">
                                    {ev.eraOrDate || `节点 ${ev.orderIndex}`}
                                  </span>
                                  <div className="sm:col-span-9 space-y-1">
                                    <p className="text-sm font-medium text-[#f4f1ea]">{ev.title}</p>
                                    <p className="text-xs text-[#d6cfc2] leading-relaxed">{ev.description}</p>
                                  </div>
                                </li>
                              ))}
                            </ol>
                          )}
                        </div>
                      )}

                      {def.key === 'appearances' && appearances.length > 0 && (
                        <div className="border-t border-[#f4f1ea]/10 pt-4 space-y-2">
                          <p className="text-xs font-mono text-[#968f84]">LINKED WORKS ({appearances.length})</p>
                          <div className="divide-y divide-[#f4f1ea]/10 border border-[#f4f1ea]/10 bg-[#0e0e10]">
                            {appearances.map((ap) => {
                              const work = workMap.get(ap.workId);
                              const perf = performerMap.get(ap.performerId);
                              return (
                                <div key={ap.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                  <div>
                                    {work ? (
                                      <button
                                        type="button"
                                        onClick={() => onNavigate({page: 'worlds', selectedWorkId: work.id})}
                                        className="text-sm font-medium text-[#c8a96e] hover:underline text-left cursor-pointer"
                                      >
                                        {work.titleZh || work.titleEn} ({work.releaseYear || '—'})
                                      </button>
                                    ) : (
                                      <span className="text-sm text-[#f4f1ea]">关联作品</span>
                                    )}
                                    <p className="text-xs text-[#968f84] mt-0.5">
                                      {[ap.role, perf ? `饰演/配音：${perf.name}` : '', ap.notes].filter(Boolean).join(' · ')}
                                    </p>
                                  </div>
                                  {work && <span className="font-mono text-xs text-[#968f84]">{work.workType}</span>}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {def.key === 'sources' && (
                        <div className="border-t border-[#f4f1ea]/10 pt-4 space-y-2">
                          <p className="text-xs font-mono text-[#968f84]">VERIFIED CITATIONS & PROVENANCE ({sources.length})</p>
                          {sources.length === 0 ? (
                            <p className="text-xs text-[#968f84]">尚未绑定外部参考来源。</p>
                          ) : (
                            <ul className="divide-y divide-[#f4f1ea]/10 border border-[#f4f1ea]/10 bg-[#0e0e10]">
                              {sources.map((src) => (
                                <li key={src.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                                  <div className="min-w-0 space-y-0.5">
                                    <p className="text-sm text-[#f4f1ea] truncate">{src.title}</p>
                                    <p className="text-[#968f84]">
                                      {SOURCE_TYPE_LABEL[src.sourceType] || src.sourceType} · 可信度：{src.credibility}
                                      {src.accessedAt ? ` · 检索于 ${src.accessedAt}` : ''}
                                    </p>
                                  </div>
                                  {src.url && isSafeHttpOrAssetUrl(src.url) && (
                                    <a
                                      href={src.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[#c8a96e] hover:text-[#dec38e] whitespace-nowrap shrink-0"
                                    >
                                      查看来源
                                      <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: Character Gallery */}
      {activeTab === 'gallery' && (
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'portrait', 'still', 'costume', 'era', 'user_upload'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setGalleryFilter(cat)}
                  className={`px-3.5 py-1.5 text-xs border transition-colors whitespace-nowrap cursor-pointer ${
                    galleryFilter === cat
                      ? 'border-[#c8a96e] bg-[#c8a96e]/15 text-[#f4f1ea]'
                      : 'border-[#f4f1ea]/15 text-[#968f84] hover:text-[#f4f1ea]'
                  }`}
                >
                  {cat === 'all' ? '全部类别' : MEDIA_CATEGORY_LABEL[cat]}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowAddMedia((prev) => !prev)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#c8a96e] text-[#0e0e10] text-xs font-semibold hover:bg-[#dec38e] whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              收录图片与来源
            </button>
          </div>

          {showAddMedia && (
            <form
              onSubmit={handleAddMediaSubmit}
              className="border border-[#c8a96e]/30 bg-[#141418] p-6 space-y-4"
            >
              <h3 className="font-serif text-xl">收录新画廊影像（请注明来源与版权信息）</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="media-title" className="block text-xs text-[#d6cfc2] mb-1">
                    图片标题 *
                  </label>
                  <input
                    id="media-title"
                    type="text"
                    value={mediaTitle}
                    onChange={(e) => setMediaTitle(e.target.value)}
                    placeholder="例如：终战红蓝战衣剧照"
                    className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-sm text-[#f4f1ea]"
                  />
                </div>
                <div>
                  <label htmlFor="media-cat" className="block text-xs text-[#d6cfc2] mb-1">
                    影像分类
                  </label>
                  <select
                    id="media-cat"
                    value={mediaCategory}
                    onChange={(e) => setMediaCategory(e.target.value as MediaCategory)}
                    className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-sm text-[#f4f1ea]"
                  >
                    <option value="portrait">角色肖像</option>
                    <option value="still">不同作品剧照</option>
                    <option value="costume">服装与造型</option>
                    <option value="era">不同时期外貌</option>
                    <option value="user_upload">私人收藏图</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="media-url" className="block text-xs text-[#d6cfc2] mb-1">
                    图片地址 URL *
                  </label>
                  <input
                    id="media-url"
                    type="text"
                    value={mediaUrl}
                    onChange={(e) => setMediaUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-sm text-[#f4f1ea]"
                  />
                </div>
                <div>
                  <label htmlFor="media-source" className="block text-xs text-[#d6cfc2] mb-1">
                    图片来源标注
                  </label>
                  <input
                    id="media-source"
                    type="text"
                    value={mediaSourceAttr}
                    onChange={(e) => setMediaSourceAttr(e.target.value)}
                    placeholder="例如：官方新闻图库 / 设定集扫描"
                    className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-sm text-[#f4f1ea]"
                  />
                </div>
                <div>
                  <label htmlFor="media-copyright" className="block text-xs text-[#d6cfc2] mb-1">
                    版权说明
                  </label>
                  <input
                    id="media-copyright"
                    type="text"
                    value={mediaCopyright}
                    onChange={(e) => setMediaCopyright(e.target.value)}
                    placeholder="例如：© Studio / 仅限私人归档"
                    className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-sm text-[#f4f1ea]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="media-caption" className="block text-xs text-[#d6cfc2] mb-1">
                    图注说明
                  </label>
                  <input
                    id="media-caption"
                    type="text"
                    value={mediaCaption}
                    onChange={(e) => setMediaCaption(e.target.value)}
                    className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-sm text-[#f4f1ea]"
                  />
                </div>
              </div>
              {mediaError && <p role="alert" className="text-xs text-amber-300">{mediaError}</p>}
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddMedia(false)}
                  className="px-4 py-2 text-xs text-[#968f84] cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#c8a96e] text-[#0e0e10] text-xs font-semibold cursor-pointer"
                >
                  保存至画廊
                </button>
              </div>
            </form>
          )}

          {filteredMedia.length === 0 ? (
            <div className="border border-[#f4f1ea]/10 bg-[#141418] p-12 text-center space-y-3">
              <ImageIcon className="w-7 h-7 text-[#968f84] mx-auto" />
              <p className="font-serif text-xl">该分类下暂未收录图片</p>
              <p className="text-xs text-[#968f84]">
                本档案馆不会未经授权抓取第三方站点图库。您可以手动添加带有明确来源与版权标注的剧照或收藏图。
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredMedia.map((asset) => (
                <figure key={asset.id} className="group border border-[#f4f1ea]/10 bg-[#141418] flex flex-col">
                  <EditorialPortraitPlate
                    src={asset.url}
                    alt={asset.title}
                    title={asset.title}
                    subtitle={MEDIA_CATEGORY_LABEL[asset.category]}
                    aspectClass="aspect-[4/3]"
                    className="border-0 border-b border-[#f4f1ea]/10"
                    onZoom={() =>
                      onOpenLightbox({
                        url: asset.url,
                        title: asset.title,
                        caption: asset.caption,
                        category: MEDIA_CATEGORY_LABEL[asset.category],
                        sourceAttribution: asset.sourceAttribution,
                        copyrightNotice: asset.copyrightNotice,
                      })
                    }
                  />
                  <figcaption className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-xs text-[#c8a96e]">{MEDIA_CATEGORY_LABEL[asset.category]}</p>
                      <p className="font-serif text-lg text-[#f4f1ea]">{asset.title}</p>
                      {asset.caption && <p className="text-xs text-[#d6cfc2] leading-relaxed">{asset.caption}</p>}
                    </div>
                    <div className="border-t border-[#f4f1ea]/10 pt-2.5 flex items-center justify-between gap-2 text-[11px] text-[#968f84]">
                      <span className="truncate">{asset.sourceAttribution || '来源待补充'}</span>
                      <button
                        type="button"
                        onClick={() => onDeleteMediaAsset(asset.id)}
                        aria-label={`删除图片 ${asset.title}`}
                        className="text-[#968f84] hover:text-red-400 shrink-0 cursor-pointer"
                      >
                        删除
                      </button>
                    </div>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: Private Collector Notes & Custom Collections (Strictly Separate from Encyclopedia) */}
      {activeTab === 'private' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSavePrivateFolio}
            className="lg:col-span-8 border border-[#f4f1ea]/10 bg-[#141418] p-6 sm:p-8 space-y-6"
          >
            <div className="border-b border-[#f4f1ea]/10 pb-4">
              <p className="font-mono text-xs tracking-widest text-[#c8a96e]">PRIVATE COLLECTOR FOLIO</p>
              <h2 className="font-serif text-2xl font-semibold mt-1">私人评分、标签与观影 / 阅读笔记</h2>
              <p className="text-xs text-[#968f84] mt-1">
                本区数据独立保存在 <span className="font-mono">userNotes</span> 集合中，与上方公共百科资料严格分离。
              </p>
            </div>

            <div className="space-y-2">
              <span className="block text-xs text-[#d6cfc2]">个人评分（1 – 5 星）</span>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRatingDraft(star)}
                    aria-label={`评为 ${star} 星`}
                    className="p-1.5 cursor-pointer"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        ratingDraft >= star ? 'text-[#c8a96e] fill-[#c8a96e]' : 'text-[#5b564f]'
                      }`}
                    />
                  </button>
                ))}
                <span className="font-mono text-xs text-[#c8a96e] ml-2 tabular-nums">
                  {ratingDraft > 0 ? `${ratingDraft}.0 / 5.0` : '未评分'}
                </span>
              </div>
            </div>

            <div>
              <label htmlFor="private-motto" className="block text-xs text-[#d6cfc2] mb-1.5">
                角色收藏卡铭言（将展示在「我的收藏 · 角色收藏卡」上）
              </label>
              <input
                id="private-motto"
                type="text"
                value={mottoDraft}
                onChange={(e) => setMottoDraft(e.target.value)}
                placeholder="例如：“恐惧是思维的杀手。”"
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-3.5 py-2.5 text-sm text-[#f4f1ea]"
              />
            </div>

            <div>
              <label htmlFor="private-tags" className="block text-xs text-[#d6cfc2] mb-1.5">
                私人标签（用逗号分隔）
              </label>
              <input
                id="private-tags"
                type="text"
                value={tagsDraft}
                onChange={(e) => setTagsDraft(e.target.value)}
                placeholder="例如：悲剧英雄, 最爱银幕演绎, 必重温"
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-3.5 py-2.5 text-sm text-[#f4f1ea]"
              />
            </div>

            <div>
              <label htmlFor="private-notes" className="block text-xs text-[#d6cfc2] mb-1.5">
                私人深度笔记与角色感想
              </label>
              <textarea
                id="private-notes"
                rows={7}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="记录您对该版本人物弧光、演员表演或原著差异的私人思考…"
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none p-3.5 text-sm text-[#f4f1ea] leading-relaxed"
              />
            </div>

            {noteSavedFeedback && (
              <p className="text-xs text-[#c8a96e]">{noteSavedFeedback}</p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-6 py-2.5 bg-[#c8a96e] text-[#0e0e10] text-sm font-semibold hover:bg-[#dec38e] cursor-pointer"
              >
                保存私人笔记
              </button>
            </div>
          </form>

          {/* Assign to Custom Collections */}
          <aside className="lg:col-span-4 border border-[#f4f1ea]/10 bg-[#141418] p-6 space-y-4">
            <h3 className="font-serif text-xl font-semibold">加入自定义收藏夹</h3>
            {dataset.collections.length === 0 ? (
              <p className="text-xs text-[#968f84]">
                尚未创建自定义收藏夹，可前往「我的收藏」页面新建主题收藏夹。
              </p>
            ) : (
              <div className="space-y-2">
                {dataset.collections.map((col) => {
                  const isIn = col.versionIds.includes(version.id);
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => onToggleCollectionMembership(col.id, version.id)}
                      className={`w-full text-left px-4 py-3 border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                        isIn
                          ? 'border-[#c8a96e] bg-[#c8a96e]/10 text-[#f4f1ea]'
                          : 'border-[#f4f1ea]/10 bg-[#0e0e10] text-[#d6cfc2] hover:border-[#f4f1ea]/30'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{col.name}</p>
                        <p className="text-[11px] text-[#968f84] font-mono tabular-nums">
                          {col.versionIds.length} 个角色
                        </p>
                      </div>
                      <span className="text-xs text-[#c8a96e] shrink-0">{isIn ? '已收入' : '+ 收入'}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>
        </section>
      )}

      {/* Quick Structured Entry Inline Modal */}
      {quickKind && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="添加结构化词条"
          className="fixed inset-0 z-50 bg-[#0a0a0c]/85 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleQuickAddSubmit}
            className="w-full max-w-md border border-[#f4f1ea]/15 bg-[#141418] p-6 space-y-4"
          >
            <h3 className="font-serif text-2xl">
              {quickKind === 'ability' && '添加能力与技能'}
              {quickKind === 'equipment' && '添加武器与装备'}
              {quickKind === 'relationship' && '添加关联人物关系'}
              {quickKind === 'timeline' && '添加时间线事件节点'}
            </h3>
            <div>
              <label className="block text-xs text-[#d6cfc2] mb-1">
                {quickKind === 'relationship' ? '关联人物名称 *' : '名称 / 事件标题 *'}
              </label>
              <input
                type="text"
                required
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-sm text-[#f4f1ea]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#d6cfc2] mb-1">
                {quickKind === 'timeline' ? '年代 / 纪元（如 2024 / 10191 AG）' : '分类 / 关系类型'}
              </label>
              <input
                type="text"
                value={quickSub}
                onChange={(e) => setQuickSub(e.target.value)}
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-sm text-[#f4f1ea]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#d6cfc2] mb-1">详细说明</label>
              <textarea
                rows={4}
                value={quickDesc}
                onChange={(e) => setQuickDesc(e.target.value)}
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 p-3 text-sm text-[#f4f1ea]"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setQuickKind(null)}
                className="px-4 py-2 text-xs text-[#968f84] cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-[#c8a96e] text-[#0e0e10] text-xs font-semibold cursor-pointer"
              >
                确认添加
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
};
