import React, {useMemo, useState} from 'react';
import {Bookmark, FolderPlus, Heart, Star, Trash2} from 'lucide-react';
import type {ActiveRoute, ArchiveDataset} from '../types/archive';
import {EditorialPortraitPlate} from './EditorialPortraitPlate';

interface CollectionViewProps {
  dataset: ArchiveDataset;
  onNavigate: (route: ActiveRoute) => void;
  onCreateCollection: (name: string, description: string) => Promise<void>;
  onDeleteCollection: (collectionId: string) => Promise<void>;
}

export const CollectionView: React.FC<CollectionViewProps> = ({
  dataset,
  onNavigate,
  onCreateCollection,
  onDeleteCollection,
}) => {
  const [tab, setTab] = useState<'favorites' | 'saved' | 'folders' | 'cards' | 'notes'>('cards');
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [folderDesc, setFolderDesc] = useState('');
  const [activeFolderId, setActiveFolderId] = useState<string | null>(dataset.collections[0]?.id || null);

  const versionMap = useMemo(
    () => new Map(dataset.characterVersions.map((v) => [v.id, v])),
    [dataset.characterVersions],
  );
  const universeMap = useMemo(() => new Map(dataset.universes.map((u) => [u.id, u])), [dataset.universes]);
  const noteByVersion = useMemo(() => new Map(dataset.userNotes.map((n) => [n.versionId, n])), [dataset.userNotes]);

  const favoriteVersions = useMemo(
    () =>
      dataset.userNotes
        .filter((n) => n.isFavorite)
        .map((n) => versionMap.get(n.versionId))
        .filter((v): v is NonNullable<typeof v> => Boolean(v)),
    [dataset.userNotes, versionMap],
  );

  const savedVersions = useMemo(
    () =>
      dataset.userNotes
        .filter((n) => n.isSaved || n.isFavorite)
        .map((n) => versionMap.get(n.versionId))
        .filter((v): v is NonNullable<typeof v> => Boolean(v)),
    [dataset.userNotes, versionMap],
  );

  const notesWithText = useMemo(
    () =>
      dataset.userNotes
        .filter((n) => n.notes.trim().length > 0 || n.cardMotto.trim().length > 0 || n.rating > 0)
        .map((n) => ({note: n, version: versionMap.get(n.versionId)}))
        .filter((item): item is {note: typeof item.note; version: NonNullable<typeof item.version>} =>
          Boolean(item.version),
        ),
    [dataset.userNotes, versionMap],
  );

  const handleFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) return;
    await onCreateCollection(folderName.trim(), folderDesc.trim());
    setFolderName('');
    setFolderDesc('');
    setShowNewFolder(false);
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-8 py-10 sm:py-14 space-y-10">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#f4f1ea]/10 pb-6">
        <div className="space-y-2">
          <p className="font-mono text-xs tracking-widest text-[#c8a96e]">PRIVATE COLLECTOR GALLERY</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold">我的私人收藏馆</h1>
          <p className="text-sm text-[#968f84]">
            私人角色收藏卡、自定义主题收藏夹、个人评分与私密笔记——与公共百科资料完全解耦保存。
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setTab('folders');
            setShowNewFolder(true);
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#c8a96e] text-[#0e0e10] text-sm font-semibold hover:bg-[#dec38e] whitespace-nowrap cursor-pointer"
        >
          <FolderPlus className="w-4 h-4" />
          新建收藏夹
        </button>
      </header>

      {/* Collection Tabs */}
      <div role="tablist" aria-label="收藏馆分类" className="flex flex-wrap items-center gap-6 border-b border-[#f4f1ea]/10">
        {[
          {key: 'cards' as const, label: `角色收藏卡 (${savedVersions.length})`},
          {key: 'favorites' as const, label: `最喜欢的人物 (${favoriteVersions.length})`},
          {key: 'saved' as const, label: `已收藏人物 (${savedVersions.length})`},
          {key: 'folders' as const, label: `自定义收藏夹 (${dataset.collections.length})`},
          {key: 'notes' as const, label: `我的私人笔记 (${notesWithText.length})`},
        ].map((item) => (
          <button
            key={item.key}
            role="tab"
            type="button"
            aria-selected={tab === item.key}
            onClick={() => setTab(item.key)}
            className={`pb-3.5 text-sm border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              tab === item.key
                ? 'border-[#c8a96e] text-[#f4f1ea] font-medium'
                : 'border-transparent text-[#968f84] hover:text-[#f4f1ea]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB: Collector Character Cards */}
      {tab === 'cards' && (
        <section>
          {savedVersions.length === 0 ? (
            <div className="border border-[#f4f1ea]/10 bg-[#141418] p-12 text-center space-y-3">
              <p className="font-serif text-xl">尚未生成私人角色收藏卡</p>
              <p className="text-sm text-[#968f84]">在人物详情页点击「收藏角色」或「加入最爱」即可铸造专属收藏卡。</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {savedVersions.map((ver) => {
                const note = noteByVersion.get(ver.id);
                const uni = universeMap.get(ver.universeId);
                return (
                  <article
                    key={ver.id}
                    className="group border border-[#c8a96e]/30 bg-gradient-to-b from-[#1a191f] to-[#121215] p-5 flex flex-col justify-between gap-5"
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#c8a96e]">
                      <span>{ver.accessionCode}</span>
                      <span className="tabular-nums">
                        {note?.rating ? `★ ${note.rating.toFixed(1)} / 5.0` : 'COLLECTOR FOLIO'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onNavigate({page: 'profile', versionId: ver.id})}
                      className="text-left block cursor-pointer"
                    >
                      <EditorialPortraitPlate
                        src={ver.portraitUrl}
                        alt={ver.displayNameZh || ver.displayNameEn}
                        title={ver.displayNameZh || ver.displayNameEn}
                        subtitle={ver.versionLabel}
                        accessionCode={ver.accessionCode}
                      />
                    </button>

                    <div className="space-y-2.5 text-center px-2">
                      <p className="text-xs text-[#968f84]">
                        {uni?.nameZh || uni?.nameEn} · {ver.versionLabel}
                      </p>
                      <h2 className="font-serif text-2xl font-semibold text-[#f4f1ea]">
                        {ver.displayNameZh || ver.displayNameEn}
                      </h2>
                      {note?.cardMotto && (
                        <p className="font-serif italic text-sm text-[#c8a96e] pt-1">
                          {note.cardMotto}
                        </p>
                      )}
                      {note?.personalTags && note.personalTags.length > 0 && (
                        <p className="text-xs text-[#968f84] pt-1">
                          {note.personalTags.join(' · ')}
                        </p>
                      )}
                    </div>

                    <div className="border-t border-[#f4f1ea]/10 pt-3 flex items-center justify-between text-xs text-[#968f84]">
                      <span>{note?.isFavorite ? '最爱馆藏' : '已收藏'}</span>
                      <button
                        type="button"
                        onClick={() => onNavigate({page: 'profile', versionId: ver.id})}
                        className="text-[#c8a96e] hover:text-[#dec38e] cursor-pointer"
                      >
                        查阅档案 →
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB: Favorites & Saved Lists */}
      {(tab === 'favorites' || tab === 'saved') && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {(tab === 'favorites' ? favoriteVersions : savedVersions).length === 0 ? (
            <div className="sm:col-span-2 lg:col-span-4 border border-[#f4f1ea]/10 bg-[#141418] p-12 text-center text-sm text-[#968f84]">
              当前分类下暂无收藏人物。
            </div>
          ) : (
            (tab === 'favorites' ? favoriteVersions : savedVersions).map((ver) => {
              const note = noteByVersion.get(ver.id);
              return (
                <button
                  key={ver.id}
                  type="button"
                  onClick={() => onNavigate({page: 'profile', versionId: ver.id})}
                  className="group text-left border border-[#f4f1ea]/10 bg-[#141418] hover:border-[#c8a96e]/50 transition-colors cursor-pointer"
                >
                  <EditorialPortraitPlate
                    src={ver.portraitUrl}
                    alt={ver.displayNameZh || ver.displayNameEn}
                    title={ver.displayNameZh || ver.displayNameEn}
                    subtitle={ver.versionLabel}
                    accessionCode={ver.accessionCode}
                    className="border-0 border-b border-[#f4f1ea]/10"
                  />
                  <div className="p-4 space-y-1">
                    <div className="flex items-center justify-between">
                      <h3 className="font-serif text-xl font-semibold text-[#f4f1ea] group-hover:text-[#c8a96e]">
                        {ver.displayNameZh || ver.displayNameEn}
                      </h3>
                      {note?.isFavorite ? (
                        <Heart className="w-4 h-4 text-[#c8a96e] fill-[#c8a96e]" />
                      ) : (
                        <Bookmark className="w-4 h-4 text-[#c8a96e]" />
                      )}
                    </div>
                    <p className="text-xs text-[#968f84]">{ver.versionLabel}</p>
                  </div>
                </button>
              );
            })
          )}
        </section>
      )}

      {/* TAB: Custom Collections */}
      {tab === 'folders' && (
        <section className="space-y-6">
          {showNewFolder && (
            <form onSubmit={handleFolderSubmit} className="border border-[#c8a96e]/35 bg-[#141418] p-6 space-y-4">
              <h2 className="font-serif text-xl">新建主题收藏夹</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  placeholder="收藏夹名称（如：诺兰三部曲 / 悲剧宿命人物）"
                  value={folderName}
                  onChange={(e) => setFolderName(e.target.value)}
                  className="bg-[#0e0e10] border border-[#f4f1ea]/15 px-3.5 py-2.5 text-sm text-[#f4f1ea]"
                />
                <input
                  type="text"
                  placeholder="收藏主题说明"
                  value={folderDesc}
                  onChange={(e) => setFolderDesc(e.target.value)}
                  className="bg-[#0e0e10] border border-[#f4f1ea]/15 px-3.5 py-2.5 text-sm text-[#f4f1ea]"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setShowNewFolder(false)} className="text-xs text-[#968f84] px-3 py-2 cursor-pointer">
                  取消
                </button>
                <button type="submit" className="px-5 py-2 bg-[#c8a96e] text-[#0e0e10] text-xs font-semibold cursor-pointer">
                  创建收藏夹
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4 space-y-3">
              {dataset.collections.length === 0 ? (
                <p className="text-sm text-[#968f84] border border-[#f4f1ea]/10 bg-[#141418] p-6">
                  尚未建立自定义收藏夹。
                </p>
              ) : (
                dataset.collections.map((col) => {
                  const isActive = (activeFolderId || dataset.collections[0]?.id) === col.id;
                  return (
                    <div
                      key={col.id}
                      className={`border p-4 transition-colors flex items-start justify-between gap-3 ${
                        isActive ? 'border-[#c8a96e] bg-[#1a191f]' : 'border-[#f4f1ea]/10 bg-[#141418]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveFolderId(col.id)}
                        className="text-left flex-1 min-w-0 cursor-pointer"
                      >
                        <p className="font-serif text-lg font-semibold text-[#f4f1ea] truncate">{col.name}</p>
                        <p className="text-xs text-[#968f84] mt-1 line-clamp-2">{col.description || '无备注'}</p>
                        <p className="font-mono text-[11px] text-[#c8a96e] mt-2 tabular-nums">
                          {col.versionIds.length} 位人物版本
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCollection(col.id)}
                        aria-label={`删除收藏夹 ${col.name}`}
                        className="p-1.5 text-[#968f84] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="lg:col-span-8">
              {(() => {
                const selected =
                  dataset.collections.find((c) => c.id === activeFolderId) || dataset.collections[0];
                if (!selected) return null;
                const members = selected.versionIds
                  .map((id) => versionMap.get(id))
                  .filter((v): v is NonNullable<typeof v> => Boolean(v));
                return (
                  <div className="space-y-5">
                    <div className="border-b border-[#f4f1ea]/10 pb-3">
                      <h3 className="font-serif text-2xl font-semibold">{selected.name}</h3>
                      <p className="text-xs text-[#968f84] mt-1">{selected.description}</p>
                    </div>
                    {members.length === 0 ? (
                      <p className="text-sm text-[#968f84] border border-[#f4f1ea]/10 bg-[#141418] p-8">
                        该收藏夹中暂无角色。您可以在任意人物详情页的「私人收藏册与笔记」中将角色收入此收藏夹。
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                        {members.map((ver) => (
                          <button
                            key={ver.id}
                            type="button"
                            onClick={() => onNavigate({page: 'profile', versionId: ver.id})}
                            className="group text-left border border-[#f4f1ea]/10 bg-[#141418] hover:border-[#c8a96e]/50 cursor-pointer"
                          >
                            <EditorialPortraitPlate
                              src={ver.portraitUrl}
                              alt={ver.displayNameZh || ver.displayNameEn}
                              title={ver.displayNameZh || ver.displayNameEn}
                              subtitle={ver.versionLabel}
                              accessionCode={ver.accessionCode}
                              className="border-0 border-b border-[#f4f1ea]/10"
                            />
                            <div className="p-3.5">
                              <p className="font-serif text-lg text-[#f4f1ea] group-hover:text-[#c8a96e]">
                                {ver.displayNameZh || ver.displayNameEn}
                              </p>
                              <p className="text-xs text-[#968f84]">{ver.versionLabel}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </section>
      )}

      {/* TAB: My Private Notes */}
      {tab === 'notes' && (
        <section className="space-y-4">
          {notesWithText.length === 0 ? (
            <div className="border border-[#f4f1ea]/10 bg-[#141418] p-12 text-center text-sm text-[#968f84]">
              您尚未撰写私人角色笔记。
            </div>
          ) : (
            <div className="divide-y divide-[#f4f1ea]/10 border border-[#f4f1ea]/10 bg-[#141418]">
              {notesWithText.map(({note, version}) => (
                <article key={note.id} className="p-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate({page: 'profile', versionId: version.id})}
                      className="font-serif text-2xl font-semibold text-[#f4f1ea] hover:text-[#c8a96e] cursor-pointer"
                    >
                      {version.displayNameZh || version.displayNameEn}
                      <span className="text-sm font-sans font-normal text-[#968f84] ml-2">
                        · {version.versionLabel}
                      </span>
                    </button>
                    {note.rating > 0 && (
                      <span className="inline-flex items-center gap-1 font-mono text-xs text-[#c8a96e] tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-[#c8a96e]" />
                        {note.rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                  {note.cardMotto && (
                    <p className="font-serif italic text-base text-[#c8a96e]">{note.cardMotto}</p>
                  )}
                  {note.notes && (
                    <p className="text-sm text-[#d6cfc2] leading-relaxed whitespace-pre-line">{note.notes}</p>
                  )}
                  {note.personalTags.length > 0 && (
                    <p className="text-xs text-[#968f84]">标签：{note.personalTags.join(' · ')}</p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
};
