import React, {useState} from 'react';
import {Upload, X} from 'lucide-react';
import type {ArchiveDataset, CharacterVersion} from '../types/archive';
import {isSafeHttpOrAssetUrl} from '../utils/archiveEngine';
import {compressImageFileToDataUrl} from '../utils/imageUpload';

export interface CharacterFormSubmission {
  mode: 'create_character' | 'create_version' | 'edit_version';
  existingVersionId?: string;
  existingCharacterId?: string;
  canonicalNameZh: string;
  canonicalNameEn: string;
  originalName: string;
  mantleOrTitle: string;
  versionLabel: string;
  accessionCode: string;
  primaryMedium: string;
  franchiseId: string;
  newFranchiseName: string;
  universeId: string;
  newUniverseName: string;
  continuityId: string;
  firstAppearanceWorkId: string;
  portraitUrl: string;
  portraitCaption: string;
  aliasesText: string;
  overviewText: string;
}

interface CharacterEditorModalProps {
  open: boolean;
  dataset: ArchiveDataset;
  editingVersion?: CharacterVersion | null;
  presetCharacterId?: string | null;
  onClose: () => void;
  onSubmit: (payload: CharacterFormSubmission) => Promise<void>;
}

export const CharacterEditorModal: React.FC<CharacterEditorModalProps> = ({
  open,
  dataset,
  editingVersion,
  presetCharacterId,
  onClose,
  onSubmit,
}) => {
  const initialCharacter = presetCharacterId
    ? dataset.characters.find((c) => c.id === presetCharacterId)
    : editingVersion
      ? dataset.characters.find((c) => c.id === editingVersion.characterId)
      : undefined;

  const initialMode: CharacterFormSubmission['mode'] = editingVersion
    ? 'edit_version'
    : presetCharacterId
      ? 'create_version'
      : 'create_character';

  const [mode, setMode] = useState<CharacterFormSubmission['mode']>(initialMode);
  const [selectedCharId, setSelectedCharId] = useState(
    presetCharacterId || editingVersion?.characterId || dataset.characters[0]?.id || '',
  );
  const [canonicalNameZh, setCanonicalNameZh] = useState(
    editingVersion?.displayNameZh || initialCharacter?.canonicalNameZh || '',
  );
  const [canonicalNameEn, setCanonicalNameEn] = useState(
    editingVersion?.displayNameEn || initialCharacter?.canonicalNameEn || '',
  );
  const [originalName, setOriginalName] = useState(
    editingVersion?.originalName || initialCharacter?.originalName || '',
  );
  const [mantleOrTitle, setMantleOrTitle] = useState(initialCharacter?.mantleOrTitle || '');
  const [versionLabel, setVersionLabel] = useState(editingVersion?.versionLabel || '');
  const [accessionCode, setAccessionCode] = useState(
    editingVersion?.accessionCode || `ARC-${String(dataset.characterVersions.length + 1).padStart(3, '0')}`,
  );
  const [primaryMedium, setPrimaryMedium] = useState(editingVersion?.primaryMedium || 'Film');
  const [franchiseId, setFranchiseId] = useState(editingVersion?.franchiseId || dataset.franchises[0]?.id || '');
  const [newFranchiseName, setNewFranchiseName] = useState('');
  const [universeId, setUniverseId] = useState(editingVersion?.universeId || dataset.universes[0]?.id || '');
  const [newUniverseName, setNewUniverseName] = useState('');
  const [continuityId, setContinuityId] = useState(editingVersion?.continuityId || '');
  const [firstAppearanceWorkId, setFirstAppearanceWorkId] = useState(editingVersion?.firstAppearanceWorkId || '');
  const [portraitUrl, setPortraitUrl] = useState(editingVersion?.portraitUrl || '');
  const [portraitCaption, setPortraitCaption] = useState(editingVersion?.portraitCaption || '');
  const [aliasesText, setAliasesText] = useState(
    editingVersion
      ? dataset.aliases
          .filter((a) => a.versionId === editingVersion.id)
          .map((a) => a.name)
          .join(', ')
      : '',
  );
  const [overviewText, setOverviewText] = useState(editingVersion?.sections.overview?.content || '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'create_character' && !canonicalNameZh.trim() && !canonicalNameEn.trim()) {
      setError('请至少填写人物中文名或英文名。');
      return;
    }
    if (mode === 'create_version' && !selectedCharId) {
      setError('请选择要关联的既有 Character Identity。');
      return;
    }
    if (!versionLabel.trim()) {
      setError('请填写明确的人物版本标签（例如：MCU Version / 漫画主宇宙版 / 1965 原著版）。');
      return;
    }
    if (portraitUrl.trim() && !isSafeHttpOrAssetUrl(portraitUrl.trim())) {
      setError('肖像图片地址仅支持安全的 http/https 链接或站内资源路径。');
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        mode,
        existingVersionId: editingVersion?.id,
        existingCharacterId: mode === 'create_character' ? undefined : selectedCharId,
        canonicalNameZh: canonicalNameZh.trim(),
        canonicalNameEn: canonicalNameEn.trim(),
        originalName: originalName.trim() || canonicalNameEn.trim() || canonicalNameZh.trim(),
        mantleOrTitle: mantleOrTitle.trim(),
        versionLabel: versionLabel.trim(),
        accessionCode: accessionCode.trim(),
        primaryMedium,
        franchiseId: newFranchiseName.trim() ? '' : franchiseId,
        newFranchiseName: newFranchiseName.trim(),
        universeId: newUniverseName.trim() ? '' : universeId,
        newUniverseName: newUniverseName.trim(),
        continuityId,
        firstAppearanceWorkId,
        portraitUrl: portraitUrl.trim(),
        portraitCaption: portraitCaption.trim(),
        aliasesText: aliasesText.trim(),
        overviewText: overviewText.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存档案时出现错误。');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingVersion ? '编辑人物版本档案' : '新建人物或版本档案'}
      className="fixed inset-0 z-50 bg-[#0a0a0c]/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl bg-[#141418] border border-[#f4f1ea]/15 my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#f4f1ea]/10">
          <div>
            <p className="font-mono text-[11px] tracking-widest text-[#c8a96e]">CURATOR ENTRY FORM</p>
            <h2 className="font-serif text-2xl font-semibold">
              {editingVersion ? '编辑人物档案' : '新增人物 / 版本档案'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭表单"
            className="p-2 text-[#968f84] hover:text-[#f4f1ea] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
          {!editingVersion && dataset.characters.length > 0 && (
            <div className="flex items-center gap-2 p-1 bg-[#0e0e10] border border-[#f4f1ea]/10">
              <button
                type="button"
                onClick={() => setMode('create_character')}
                className={`flex-1 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  mode === 'create_character' ? 'bg-[#222229] text-[#f4f1ea]' : 'text-[#968f84] hover:text-[#f4f1ea]'
                }`}
              >
                新建独立人物身份 + 首个版本
              </button>
              <button
                type="button"
                onClick={() => setMode('create_version')}
                className={`flex-1 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  mode === 'create_version' ? 'bg-[#222229] text-[#f4f1ea]' : 'text-[#968f84] hover:text-[#f4f1ea]'
                }`}
              >
                为既有人物添加新连续性版本
              </button>
            </div>
          )}

          {mode === 'create_version' && (
            <div>
              <label htmlFor="existing-char-select" className="block text-xs text-[#d6cfc2] mb-1.5">
                关联人物身份 (Character Identity) *
              </label>
              <select
                id="existing-char-select"
                value={selectedCharId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedCharId(id);
                  const found = dataset.characters.find((c) => c.id === id);
                  if (found) {
                    setCanonicalNameZh(found.canonicalNameZh);
                    setCanonicalNameEn(found.canonicalNameEn);
                    setOriginalName(found.originalName);
                    setMantleOrTitle(found.mantleOrTitle);
                  }
                }}
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2.5 text-sm text-[#f4f1ea]"
              >
                {dataset.characters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.canonicalNameZh || c.canonicalNameEn} ({c.canonicalNameEn})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="char-name-zh" className="block text-xs text-[#d6cfc2] mb-1.5">
                中文名 *
              </label>
              <input
                id="char-name-zh"
                type="text"
                value={canonicalNameZh}
                onChange={(e) => setCanonicalNameZh(e.target.value)}
                placeholder="例如：彼得·帕克 / 布鲁斯·韦恩"
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-3 py-2.5 text-sm text-[#f4f1ea]"
              />
            </div>

            <div>
              <label htmlFor="char-name-en" className="block text-xs text-[#d6cfc2] mb-1.5">
                英文名
              </label>
              <input
                id="char-name-en"
                type="text"
                value={canonicalNameEn}
                onChange={(e) => setCanonicalNameEn(e.target.value)}
                placeholder="e.g. Bruce Wayne"
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-3 py-2.5 text-sm text-[#f4f1ea]"
              />
            </div>

            <div>
              <label htmlFor="char-original-name" className="block text-xs text-[#d6cfc2] mb-1.5">
                原名 / 全名
              </label>
              <input
                id="char-original-name"
                type="text"
                value={originalName}
                onChange={(e) => setOriginalName(e.target.value)}
                placeholder="例如：Bruce Thomas Wayne"
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-3 py-2.5 text-sm text-[#f4f1ea]"
              />
            </div>

            <div>
              <label htmlFor="char-version-label" className="block text-xs text-[#d6cfc2] mb-1.5">
                人物版本名称 (Character Version) *
              </label>
              <input
                id="char-version-label"
                type="text"
                value={versionLabel}
                onChange={(e) => setVersionLabel(e.target.value)}
                placeholder="例如：Nolan Dark Knight Trilogy Version"
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-3 py-2.5 text-sm text-[#f4f1ea]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="char-medium" className="block text-xs text-[#d6cfc2] mb-1.5">
                主要媒介
              </label>
              <select
                id="char-medium"
                value={primaryMedium}
                onChange={(e) => setPrimaryMedium(e.target.value)}
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2.5 text-sm text-[#f4f1ea]"
              >
                <option value="Film">Film（电影）</option>
                <option value="TV Series">TV Series（剧集）</option>
                <option value="Comic">Comic（漫画）</option>
                <option value="Animation">Animation（动画）</option>
                <option value="Video Game">Video Game（电子游戏）</option>
                <option value="Novel">Novel（小说文学）</option>
                <option value="Other">Other（其他）</option>
              </select>
            </div>

            <div>
              <label htmlFor="char-mantle" className="block text-xs text-[#d6cfc2] mb-1.5">
                称号 / 代号
              </label>
              <input
                id="char-mantle"
                type="text"
                value={mantleOrTitle}
                onChange={(e) => setMantleOrTitle(e.target.value)}
                placeholder="例如：Batman / 蝙蝠侠"
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-3 py-2.5 text-sm text-[#f4f1ea]"
              />
            </div>

            <div>
              <label htmlFor="char-accession" className="block text-xs text-[#d6cfc2] mb-1.5">
                馆藏编号
              </label>
              <input
                id="char-accession"
                type="text"
                value={accessionCode}
                onChange={(e) => setAccessionCode(e.target.value)}
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-3 py-2.5 text-sm font-mono text-[#f4f1ea]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="char-franchise" className="block text-xs text-[#d6cfc2] mb-1.5">
                所属系列 (Franchise)
              </label>
              <select
                id="char-franchise"
                value={franchiseId}
                onChange={(e) => setFranchiseId(e.target.value)}
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2.5 text-sm text-[#f4f1ea]"
              >
                <option value="">— 选择或下方新建系列 —</option>
                {dataset.franchises.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nameZh || f.nameEn}
                  </option>
                ))}
              </select>
              <input
                type="text"
                aria-label="或输入新系列名称"
                value={newFranchiseName}
                onChange={(e) => setNewFranchiseName(e.target.value)}
                placeholder="或输入新系列名称（可选）"
                className="mt-2 w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-3 py-2 text-xs text-[#f4f1ea]"
              />
            </div>

            <div>
              <label htmlFor="char-universe" className="block text-xs text-[#d6cfc2] mb-1.5">
                所属宇宙 (Universe)
              </label>
              <select
                id="char-universe"
                value={universeId}
                onChange={(e) => setUniverseId(e.target.value)}
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2.5 text-sm text-[#f4f1ea]"
              >
                <option value="">— 选择或下方新建宇宙 —</option>
                {dataset.universes.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nameZh || u.nameEn} {u.designation ? `(${u.designation})` : ''}
                  </option>
                ))}
              </select>
              <input
                type="text"
                aria-label="或输入新宇宙名称"
                value={newUniverseName}
                onChange={(e) => setNewUniverseName(e.target.value)}
                placeholder="或输入新宇宙名称（可选）"
                className="mt-2 w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-3 py-2 text-xs text-[#f4f1ea]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="char-continuity" className="block text-xs text-[#d6cfc2] mb-1.5">
                所属连续性 (Continuity)
              </label>
              <select
                id="char-continuity"
                value={continuityId}
                onChange={(e) => setContinuityId(e.target.value)}
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2.5 text-sm text-[#f4f1ea]"
              >
                <option value="">未指定</option>
                {dataset.continuities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="char-first-work" className="block text-xs text-[#d6cfc2] mb-1.5">
                首次登场作品
              </label>
              <select
                id="char-first-work"
                value={firstAppearanceWorkId}
                onChange={(e) => setFirstAppearanceWorkId(e.target.value)}
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2.5 text-sm text-[#f4f1ea]"
              >
                <option value="">待补充</option>
                {dataset.works.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.titleZh || w.titleEn} ({w.releaseYear || '—'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="char-aliases" className="block text-xs text-[#d6cfc2] mb-1.5">
              别名（多个用逗号分隔）
            </label>
            <input
              id="char-aliases"
              type="text"
              value={aliasesText}
              onChange={(e) => setAliasesText(e.target.value)}
              placeholder="例如：Dark Knight, Caped Crusader, 黑暗骑士"
              className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-3 py-2.5 text-sm text-[#f4f1ea]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="char-portrait-url" className="block text-xs text-[#d6cfc2]">
                  肖像图片 URL 或本地上传（可选）
                </label>
                <label className="inline-flex items-center gap-1 text-[11px] text-[#c8a96e] hover:text-[#dec38e] cursor-pointer">
                  <Upload className="w-3 h-3" />
                  上传本地图
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setError(null);
                      try {
                        const res = await compressImageFileToDataUrl(file, 900);
                        setPortraitUrl(res.dataUrl);
                        if (!portraitCaption.trim()) {
                          setPortraitCaption(`本地上传肖像（${res.width}×${res.height}）`);
                        }
                      } catch (err) {
                        setError(err instanceof Error ? err.message : '肖像图片处理失败。');
                      }
                    }}
                    className="sr-only"
                  />
                </label>
              </div>
              <input
                id="char-portrait-url"
                type="text"
                value={portraitUrl.startsWith('data:image/') ? '[已载入本地上传肖像]' : portraitUrl}
                onChange={(e) => setPortraitUrl(e.target.value)}
                placeholder="https://... 或点击右侧上传本地图片"
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-3 py-2.5 text-sm text-[#f4f1ea]"
              />
            </div>
            <div>
              <label htmlFor="char-portrait-caption" className="block text-xs text-[#d6cfc2] mb-1.5">
                肖像说明 / 来源标注
              </label>
              <input
                id="char-portrait-caption"
                type="text"
                value={portraitCaption}
                onChange={(e) => setPortraitCaption(e.target.value)}
                placeholder="例如：官方剧照 / 个人收藏版画"
                className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-3 py-2.5 text-sm text-[#f4f1ea]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="char-overview" className="block text-xs text-[#d6cfc2] mb-1.5">
              人物概览 (Overview，留空则标记为待补充)
            </label>
            <textarea
              id="char-overview"
              rows={4}
              value={overviewText}
              onChange={(e) => setOverviewText(e.target.value)}
              placeholder="简述该版本人物的核心定位、故事背景与独特之处…"
              className="w-full bg-[#0e0e10] border border-[#f4f1ea]/15 focus:border-[#c8a96e] focus:outline-none px-3 py-2.5 text-sm text-[#f4f1ea] leading-relaxed"
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-amber-300 border border-amber-500/30 bg-amber-950/30 px-4 py-2.5">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#f4f1ea]/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm text-[#968f84] hover:text-[#f4f1ea] cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 bg-[#c8a96e] text-[#0e0e10] text-sm font-semibold hover:bg-[#dec38e] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving ? '正在保存…' : editingVersion ? '保存修改' : '确认创建档案'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
