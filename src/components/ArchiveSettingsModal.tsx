import React, {useRef, useState} from 'react';
import {
  Cloud,
  Download,
  Github,
  LogIn,
  LogOut,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {ArchiveDataset} from '../types/archive';
import {buildArchiveBackup, parseArchiveBackup} from '../utils/archiveEngine';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface ArchiveSettingsModalProps {
  open: boolean;
  onClose: () => void;
  dataset: ArchiveDataset;
  user: {uid: string; email: string | null; displayName: string | null} | null;
  isDemoMode: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onSeedSample: () => Promise<void>;
  onClearSample: () => Promise<void>;
  onImportDataset: (dataset: ArchiveDataset) => Promise<void>;
}

export const ArchiveSettingsModal: React.FC<ArchiveSettingsModalProps> = ({
  open,
  onClose,
  dataset,
  user,
  isDemoMode,
  onSignIn,
  onSignOut,
  onSeedSample,
  onClearSample,
  onImportDataset,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // GitHub Sync inputs (token held transiently in React state only, never stored in localStorage)
  const [ghOwner, setGhOwner] = useState('');
  const [ghRepo, setGhRepo] = useState('');
  const [ghBranch, setGhBranch] = useState('main');
  const [ghPath, setGhPath] = useState('character-archive-backup.json');
  const [ghToken, setGhToken] = useState('');

  if (!open) return null;

  const hasSampleEntries = dataset.characterVersions.some((v) => v.isSample);

  const handleDownloadJson = () => {
    const backup = buildArchiveBackup(dataset);
    const blob = new Blob([JSON.stringify(backup, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `character-archive-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('已导出完整 22 类数据结构 JSON 备份文件。');
    setErrorMsg(null);
  };

  const handleUploadJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const text = await file.text();
      const parsed = parseArchiveBackup(text);
      if (!parsed.ok) {
        setErrorMsg(parsed.error);
        return;
      }
      setBusy(true);
      await onImportDataset(parsed.dataset);
      setStatusMsg('备份恢复成功，所有档案与私人笔记已同步加载。');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '导入备份失败。');
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleGithubSync = async (action: 'push' | 'pull') => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (!ghOwner.trim() || !ghRepo.trim() || !ghToken.trim()) {
      setErrorMsg('请填写 GitHub 用户名/组织、仓库名及 Personal Access Token。');
      return;
    }

    setBusy(true);
    try {
      const resp = await fetch('/api/github/sync', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          action,
          owner: ghOwner.trim(),
          repo: ghRepo.trim(),
          branch: ghBranch.trim() || 'main',
          filePath: ghPath.trim() || 'character-archive-backup.json',
          token: ghToken.trim(),
          ...(action === 'push' ? {snapshot: buildArchiveBackup(dataset)} : {}),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorMsg(data?.error || 'GitHub 同步失败。');
        return;
      }

      if (action === 'pull') {
        const parsed = parseArchiveBackup(JSON.stringify(data.snapshot));
        if (!parsed.ok) {
          setErrorMsg(parsed.error);
          return;
        }
        await onImportDataset(parsed.dataset);
        setStatusMsg(`已从 GitHub 仓库拉取并恢复最新档案馆快照。`);
      } else {
        setStatusMsg(`已将档案馆快照推送至 GitHub（提交 ${String(data.commitSha || '').slice(0, 7)}）。`);
      }
    } catch {
      setErrorMsg('GitHub 同步请求失败，请检查网络或 Token 权限。');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="私人档案馆设置、数据备份与 GitHub 同步"
      className="fixed inset-0 z-50 bg-[#0a0a0c]/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl bg-[#141418] border border-[#f4f1ea]/15 my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#f4f1ea]/10">
          <div>
            <p className="font-mono text-[11px] tracking-widest text-[#c8a96e]">VAULT, BACKUP & SYNC</p>
            <h2 className="font-serif text-2xl font-semibold">档案馆账号、备份与同步</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭设置窗口"
            className="p-2 text-[#968f84] hover:text-[#f4f1ea] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-7 max-h-[78vh] overflow-y-auto">
          {statusMsg && (
            <p className="text-xs text-[#c8a96e] border border-[#c8a96e]/35 bg-[#c8a96e]/10 px-4 py-3">
              {statusMsg}
            </p>
          )}
          {errorMsg && (
            <p role="alert" className="text-xs text-amber-300 border border-amber-500/35 bg-amber-950/30 px-4 py-3">
              {errorMsg}
            </p>
          )}

          {/* Section 1: Firebase Auth & Firestore Status */}
          <section className="space-y-3 border-b border-[#f4f1ea]/10 pb-6">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-medium text-[#f4f1ea] inline-flex items-center gap-2">
                  <Cloud className="w-4 h-4 text-[#c8a96e]" />
                  {user ? '已连接 Firebase Firestore 私人数据库' : '当前为示例预览模式（未登录）'}
                </p>
                <p className="text-xs text-[#968f84]">
                  {user
                    ? `账号：${user.displayName || 'Archivist'} (${user.email || user.uid})`
                    : '使用您的 Google 账号登录后，所有档案、收藏夹与私人笔记将永久保存至您专属的 Firestore 数据库。'}
                </p>
              </div>
              {user ? (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#f4f1ea]/20 text-xs text-[#f4f1ea] hover:border-red-400 hover:text-red-300 whitespace-nowrap cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  退出登录
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#c8a96e] text-[#0e0e10] text-xs font-semibold hover:bg-[#dec38e] whitespace-nowrap cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Google 登录
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              {!hasSampleEntries && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setErrorMsg(null);
                    try {
                      await onSeedSample();
                      setStatusMsg('已导入 4 份标记为「示例」的参考人物档案（可随时一键清除）。');
                    } catch (err) {
                      setErrorMsg(err instanceof Error ? err.message : '导入示例档案失败。');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-4 py-2 border border-[#f4f1ea]/20 text-xs text-[#f4f1ea] hover:border-[#c8a96e] cursor-pointer"
                >
                  导入示例人物档案（4 份）
                </button>
              )}

              {hasSampleEntries && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setErrorMsg(null);
                    try {
                      await onClearSample();
                      setStatusMsg('已彻底删除所有标记为「示例」的档案记录。');
                    } catch (err) {
                      setErrorMsg(err instanceof Error ? err.message : '清除示例档案失败。');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 border border-red-500/35 text-xs text-red-300 hover:bg-red-950/30 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  一键清除全部示例档案
                </button>
              )}
            </div>
          </section>

          {/* Section 2: JSON Export & Import */}
          <section className="space-y-3 border-b border-[#f4f1ea]/10 pb-6">
            <h3 className="font-serif text-xl font-semibold">JSON 完整数据备份与迁移</h3>
            <p className="text-xs text-[#968f84]">
              完整导出全部 22 类核心数据表（人物、版本、宇宙、作品、时间线、来源、收藏夹与私人笔记），确保未来随时无损迁移。
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={handleDownloadJson}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1e1e24] border border-[#c8a96e]/50 text-xs font-medium text-[#f4f1ea] hover:bg-[#c8a96e] hover:text-[#0e0e10] cursor-pointer"
              >
                <Download className="w-4 h-4" />
                导出 JSON 备份
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#f4f1ea]/20 text-xs text-[#f4f1ea] hover:border-[#c8a96e] cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                导入 JSON 恢复
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleUploadJson}
                className="hidden"
              />
            </div>
          </section>

          {/* Section 3: GitHub Repository Sync */}
          <section className="space-y-3 border-b border-[#f4f1ea]/10 pb-6">
            <div className="flex items-center gap-2">
              <Github className="w-4 h-4 text-[#c8a96e]" />
              <h3 className="font-serif text-xl font-semibold">GitHub 私人仓库备份同步</h3>
            </div>
            <p className="text-xs text-[#968f84]">
              将您的档案馆 JSON 快照直接推送至私人 GitHub 仓库或从仓库拉取恢复。Token 仅用于本次 HTTPS 请求，不会被持久化保存在本地或服务端。
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <input
                type="text"
                placeholder="GitHub 用户名 / Owner"
                value={ghOwner}
                onChange={(e) => setGhOwner(e.target.value)}
                className="bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-xs text-[#f4f1ea]"
              />
              <input
                type="text"
                placeholder="仓库名称 (Repo)"
                value={ghRepo}
                onChange={(e) => setGhRepo(e.target.value)}
                className="bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-xs text-[#f4f1ea]"
              />
              <input
                type="text"
                placeholder="分支（默认 main）"
                value={ghBranch}
                onChange={(e) => setGhBranch(e.target.value)}
                className="bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-xs font-mono text-[#f4f1ea]"
              />
              <input
                type="text"
                placeholder="快照路径（如 backups/archive.json）"
                value={ghPath}
                onChange={(e) => setGhPath(e.target.value)}
                className="bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-xs font-mono text-[#f4f1ea]"
              />
              <input
                type="password"
                placeholder="GitHub Personal Access Token (contents:write)"
                value={ghToken}
                onChange={(e) => setGhToken(e.target.value)}
                className="sm:col-span-2 bg-[#0e0e10] border border-[#f4f1ea]/15 px-3 py-2 text-xs text-[#f4f1ea]"
              />
            </div>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleGithubSync('push')}
                className="px-4 py-2 bg-[#c8a96e] text-[#0e0e10] text-xs font-semibold hover:bg-[#dec38e] disabled:opacity-50 cursor-pointer"
              >
                推送快照至 GitHub
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleGithubSync('pull')}
                className="px-4 py-2 border border-[#f4f1ea]/20 text-xs text-[#f4f1ea] hover:border-[#c8a96e] disabled:opacity-50 cursor-pointer"
              >
                从 GitHub 拉取恢复
              </button>
            </div>
          </section>

          {/* Section 4: PWA Installation */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-medium text-[#f4f1ea] inline-flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-[#c8a96e]" />
                  PWA 桌面 / 移动端应用安装
                </p>
                <p className="text-xs text-[#968f84]">
                  {isInstalled
                    ? '当前已以独立 PWA 应用模式运行。'
                    : isDemoMode
                      ? '已配置 Web App Manifest 与 Service Worker，可添加到主屏幕作为独立档案馆使用。'
                      : '已就绪：支持添加到主屏幕独立启动与资源缓存。'}
                </p>
              </div>
              {!isInstalled && isInstallable && (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="px-4 py-2 bg-[#c8a96e] text-[#0e0e10] text-xs font-semibold hover:bg-[#dec38e] whitespace-nowrap cursor-pointer"
                >
                  安装应用
                </button>
              )}
              {!isInstalled && !isInstallable && isIOS && (
                <button
                  type="button"
                  onClick={() => setShowIOSGuide((p) => !p)}
                  className="px-4 py-2 border border-[#f4f1ea]/20 text-xs text-[#f4f1ea] whitespace-nowrap cursor-pointer"
                >
                  iOS 安装指引
                </button>
              )}
            </div>
            {showIOSGuide && (
              <p className="text-xs text-[#d6cfc2] border border-[#f4f1ea]/10 bg-[#0e0e10] p-3">
                在 Safari 底部工具栏点击「分享」按钮，向下滑动选择「添加到主屏幕」，即可作为独立 App 启动 Character Archive。
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
