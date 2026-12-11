import React, {useState} from 'react';
import {Menu, X} from 'lucide-react';
import type {ActiveRoute} from '../types/archive';

interface ArchiveHeaderProps {
  route: ActiveRoute;
  onNavigate: (route: ActiveRoute) => void;
  userDisplayName: string | null;
  isDemoMode: boolean;
  onOpenSettings: () => void;
  onSignIn: () => void;
}

const NAV_ITEMS: Array<{key: ActiveRoute['page']; label: string}> = [
  {key: 'discover', label: '首页'},
  {key: 'characters', label: '人物百科'},
  {key: 'worlds', label: '世界与作品'},
  {key: 'collection', label: '我的收藏'},
  {key: 'research', label: 'Fandom / 研究'},
];

export const ArchiveHeader: React.FC<ArchiveHeaderProps> = ({
  route,
  onNavigate,
  userDisplayName,
  isDemoMode,
  onOpenSettings,
  onSignIn,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (page: ActiveRoute['page']) => {
    setMobileOpen(false);
    if (page === 'discover') onNavigate({page: 'discover'});
    else if (page === 'characters') onNavigate({page: 'characters'});
    else if (page === 'worlds') onNavigate({page: 'worlds'});
    else if (page === 'collection') onNavigate({page: 'collection'});
    else if (page === 'research') onNavigate({page: 'research'});
  };

  const activeNavKey = route.page === 'profile' ? 'characters' : route.page;

  return (
    <header className="sticky top-0 z-40 bg-[#0e0e10]/95 backdrop-blur-md border-b border-[#f4f1ea]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('discover')}
          className="font-serif text-xl sm:text-2xl font-semibold tracking-wide text-[#f4f1ea] hover:text-[#c8a96e] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Character Archive
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav aria-label="主导航" className="hidden md:flex items-center gap-7 text-sm">
          {NAV_ITEMS.map((item) => {
            const isActive = activeNavKey === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNav(item.key)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#f4f1ea] font-medium'
                    : 'text-[#968f84] hover:text-[#f4f1ea]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute left-0 right-0 -bottom-[19px] h-[1.5px] bg-[#c8a96e]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          {userDisplayName || isDemoMode ? (
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-4 py-2 text-xs sm:text-sm font-medium border border-[#c8a96e]/50 text-[#f4f1ea] hover:bg-[#c8a96e] hover:text-[#0e0e10] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {userDisplayName ? '档案馆与备份' : '登录 / 备份'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-xs sm:text-sm font-medium bg-[#c8a96e] text-[#0e0e10] hover:bg-[#dec38e] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Google 登录
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? '关闭导航菜单' : '打开导航菜单'}
            aria-expanded={mobileOpen}
            className="md:hidden p-2 text-[#f4f1ea] hover:text-[#c8a96e] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          aria-label="移动端导航"
          className="md:hidden border-t border-[#f4f1ea]/10 bg-[#141418] px-4 py-3 flex flex-col gap-1"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeNavKey === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNav(item.key)}
                aria-current={isActive ? 'page' : undefined}
                className={`text-left px-3 py-2.5 text-sm transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#c8a96e] font-medium bg-[#1e1e23]'
                    : 'text-[#d6cfc2] hover:text-[#f4f1ea]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
};
