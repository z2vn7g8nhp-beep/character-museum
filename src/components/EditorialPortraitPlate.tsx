import React, {useEffect, useState} from 'react';
import {Maximize2} from 'lucide-react';
import {isSafeHttpOrAssetUrl} from '../utils/archiveEngine';
import {buildImageProxyUrl, isAllowedProxyImageUrl} from '../utils/imageProxy';

interface EditorialPortraitPlateProps {
  src?: string;
  alt: string;
  title: string;
  subtitle?: string;
  accessionCode?: string;
  aspectClass?: string;
  onZoom?: () => void;
  className?: string;
}

export const EditorialPortraitPlate: React.FC<EditorialPortraitPlateProps> = ({
  src,
  alt,
  title,
  subtitle,
  accessionCode,
  aspectClass = 'aspect-[3/4]',
  onZoom,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  const rawTrimmed = typeof src === 'string' ? src.trim() : '';
  const resolvedSrc = rawTrimmed
    ? isAllowedProxyImageUrl(rawTrimmed)
      ? buildImageProxyUrl(rawTrimmed, 720)
      : isSafeHttpOrAssetUrl(rawTrimmed)
        ? rawTrimmed
        : ''
    : '';

  useEffect(() => {
    setFailed(false);
  }, [resolvedSrc]);

  const showImage = Boolean(resolvedSrc) && !failed;

  const monogram =
    title
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || 'CA';

  return (
    <div
      className={`relative overflow-hidden bg-[#16161a] border border-[#f4f1ea]/10 ${aspectClass} ${className}`}
    >
      {showImage ? (
        <>
          <img
            src={resolvedSrc}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0e0e10]/65 via-transparent to-transparent" />
        </>
      ) : (
        <div className="w-full h-full flex flex-col justify-between p-5 bg-[radial-gradient(circle_at_28%_22%,rgba(200,169,110,0.14),transparent_58%),linear-gradient(180deg,#1a1a20_0%,#111114_100%)]">
          <div className="flex items-center justify-between text-[11px] font-mono tracking-wider text-[#968f84]">
            <span>{accessionCode || 'FOLIO PLATE'}</span>
            <span>ARCHIVAL</span>
          </div>

          <div className="my-auto flex flex-col items-center text-center px-3">
            <div className="w-20 h-20 border border-[#c8a96e]/35 flex items-center justify-center mb-4">
              <div className="w-16 h-16 border border-[#c8a96e]/20 flex items-center justify-center">
                <span className="font-serif text-3xl text-[#c8a96e] tracking-wide">{monogram}</span>
              </div>
            </div>
            <p className="font-serif text-lg text-[#f4f1ea] leading-snug line-clamp-2">{title}</p>
            {subtitle && (
              <p className="mt-1 text-xs text-[#968f84] line-clamp-1">{subtitle}</p>
            )}
          </div>

          <div className="border-t border-[#f4f1ea]/10 pt-2.5 flex items-center justify-between text-[11px] text-[#968f84]">
            <span>待补充肖像剧照</span>
            <span className="font-mono">3:4</span>
          </div>
        </div>
      )}

      {onZoom && showImage && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onZoom();
          }}
          aria-label={`放大查看 ${title} 图片`}
          className="absolute top-3 right-3 p-2 bg-[#0e0e10]/80 text-[#f4f1ea] border border-[#f4f1ea]/20 hover:border-[#c8a96e] hover:text-[#c8a96e] transition-colors cursor-pointer"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
