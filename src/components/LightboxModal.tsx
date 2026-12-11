import React, {useEffect} from 'react';
import {X} from 'lucide-react';
import {isSafeHttpOrAssetUrl} from '../utils/archiveEngine';
import {buildImageProxyUrl, isAllowedProxyImageUrl} from '../utils/imageProxy';

export interface LightboxImageItem {
  url: string;
  title: string;
  caption?: string;
  category?: string;
  sourceAttribution?: string;
  copyrightNotice?: string;
}

interface LightboxModalProps {
  item: LightboxImageItem | null;
  onClose: () => void;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({item, onClose}) => {
  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const rawTrimmed = item.url.trim();
  const resolvedUrl = rawTrimmed
    ? isAllowedProxyImageUrl(rawTrimmed)
      ? buildImageProxyUrl(rawTrimmed, 1000)
      : isSafeHttpOrAssetUrl(rawTrimmed)
        ? rawTrimmed
        : ''
    : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`图片放大查看：${item.title}`}
      className="fixed inset-0 z-50 bg-[#0a0a0c]/95 flex flex-col justify-between p-4 sm:p-8"
      onClick={onClose}
    >
      <div className="flex items-center justify-between max-w-6xl w-full mx-auto">
        <div className="min-w-0">
          <h2 className="font-serif text-xl sm:text-2xl text-[#f4f1ea] truncate">{item.title}</h2>
          {item.category && (
            <p className="text-xs text-[#968f84] mt-0.5">{item.category}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭大图预览"
          className="p-2.5 border border-[#f4f1ea]/20 text-[#f4f1ea] hover:border-[#c8a96e] hover:text-[#c8a96e] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div
        className="flex-1 flex items-center justify-center my-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {resolvedUrl && (
          <img
            src={resolvedUrl}
            alt={item.title}
            referrerPolicy="no-referrer"
            className="max-h-[74vh] max-w-full object-contain border border-[#f4f1ea]/10"
          />
        )}
      </div>

      <div
        className="max-w-4xl w-full mx-auto border-t border-[#f4f1ea]/10 pt-4 text-sm text-[#d6cfc2] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="font-serif italic text-base text-[#f4f1ea]">
          {item.caption || item.title}
        </p>
        <div className="text-xs text-[#968f84] flex flex-wrap items-center gap-x-3 gap-y-1">
          {item.sourceAttribution && <span>来源：{item.sourceAttribution}</span>}
          {item.copyrightNotice && <span>版权声明：{item.copyrightNotice}</span>}
        </div>
      </div>
    </div>
  );
};
