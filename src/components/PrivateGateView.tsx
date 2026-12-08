import React from 'react';
import {ArrowRight, Lock, Sparkles} from 'lucide-react';
import {HERO_BANNER_IMAGE} from '../data/sampleArchive';

interface PrivateGateViewProps {
  onSignIn: () => void;
  onEnterPreview: () => void;
  authBusy: boolean;
  authError: string | null;
}

export const PrivateGateView: React.FC<PrivateGateViewProps> = ({
  onSignIn,
  onEnterPreview,
  authBusy,
  authError,
}) => {
  return (
    <main className="min-h-screen bg-[#0e0e10] text-[#f4f1ea] grid grid-cols-1 lg:grid-cols-12 items-stretch">
      <section className="lg:col-span-6 flex flex-col justify-between p-8 sm:p-14 lg:p-20 border-b lg:border-b-0 lg:border-r border-[#f4f1ea]/10">
        <div className="flex items-center justify-between text-xs font-mono tracking-widest text-[#968f84]">
          <span>PRIVATE ARCHIVE FOLIO</span>
          <span>EDITION I</span>
        </div>

        <div className="my-12 lg:my-auto max-w-xl space-y-6">
          <p className="text-xs tracking-[0.22em] uppercase text-[#c8a96e]">
            The Universal Fictional Character Encyclopedia
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.1] text-[#f4f1ea]">
            Character Archive
          </h1>
          <p className="text-base sm:text-lg text-[#d6cfc2] leading-relaxed">
            私人专属的跨媒体虚构人物百科与角色收藏馆。以独立连续性与版本体系整理电影、剧集、漫画、动画、游戏与文学人物，将公共百科考据与私人收藏册、笔记和图片画廊妥善分离。
          </p>

          <div className="pt-4 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                disabled={authBusy}
                onClick={onSignIn}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 bg-[#c8a96e] text-[#0e0e10] text-sm font-semibold hover:bg-[#dec38e] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                {authBusy ? '正在连接 Google 账号…' : '使用 Google 登录私人档案馆'}
              </button>

              <button
                type="button"
                onClick={onEnterPreview}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 border border-[#f4f1ea]/20 text-[#f4f1ea] text-sm font-medium hover:border-[#c8a96e] hover:text-[#c8a96e] transition-colors whitespace-nowrap cursor-pointer"
              >
                浏览示例馆藏
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {authError && (
              <p role="alert" className="text-sm text-amber-300 border border-amber-500/30 bg-amber-950/30 px-4 py-3">
                {authError}
              </p>
            )}

            <p className="text-xs text-[#968f84] leading-relaxed">
              私人档案馆默认仅允许您本人的已验证 Google 账号读写 Firestore 数据库。示例馆藏仅在当前浏览器会话展示，便于提前体验数据结构与阅读界面。
            </p>
          </div>
        </div>

        <div className="border-t border-[#f4f1ea]/10 pt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[#968f84]">
          <div>
            <p className="text-[#f4f1ea] font-medium mb-1">严格版本隔离</p>
            <p>同名身份、平行宇宙与不同改编线独立建档</p>
          </div>
          <div>
            <p className="text-[#f4f1ea] font-medium mb-1">14 卷百科结构</p>
            <p>双向关联作品、关系、时间线与来源考据</p>
          </div>
          <div>
            <p className="text-[#f4f1ea] font-medium mb-1 inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#c8a96e]" />
              联网 AI 研究审核
            </p>
            <p>人工审核入库，绝不覆盖手动编辑</p>
          </div>
        </div>
      </section>

      <section className="lg:col-span-6 relative min-h-[360px] lg:min-h-screen overflow-hidden bg-[#141418]">
        <img
          src={HERO_BANNER_IMAGE}
          alt="Character Archive 私人电影资料馆与阅览室"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0e0e10] via-[#0e0e10]/30 to-transparent" />
        <div className="absolute bottom-8 left-8 right-8 border-t border-[#f4f1ea]/20 pt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="font-serif italic text-xl text-[#f4f1ea]">
              “Every continuity deserves its own monograph.”
            </p>
            <p className="text-xs text-[#d6cfc2] mt-1">
              Firebase Firestore 持久化 · 服务端 Gemini 联网检索 · JSON 与 GitHub 备份
            </p>
          </div>
          <span className="font-mono text-xs text-[#c8a96e] shrink-0">NO. 001 / FOLIO</span>
        </div>
      </section>
    </main>
  );
};
