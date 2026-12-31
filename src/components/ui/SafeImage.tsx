import { useEffect, useRef, useState } from 'react';
import { Camera, MapPin, Maximize2 } from 'lucide-react';
import {
  isValidPlaceImageUrl,
  normalizeWikimediaImageUrl,
  toCardThumbnailUrl,
} from '../../utils/placeImages';

interface SafeImageProps {
  src?: string | null;
  alt: string;
  location?: string;
  className?: string;
  aspectRatioClass?: string;
  badge?: string;
  category?: string;
  showZoomIcon?: boolean;
  loading?: 'eager' | 'lazy';
  thumbnail?: boolean;
  onPreview?: () => void;
}

export function SafeImage({
  src,
  alt,
  location,
  className = '',
  aspectRatioClass = 'aspect-[16/10]',
  badge,
  category,
  showZoomIcon = true,
  loading = 'lazy',
  thumbnail = true,
  onPreview,
}: SafeImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const normalized = isValidPlaceImageUrl(src)
    ? normalizeWikimediaImageUrl(src)
    : null;
  const safeSrc = normalized
    ? thumbnail
      ? toCardThumbnailUrl(normalized)
      : normalized
    : null;

  useEffect(() => {
    setHasError(false);
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [safeSrc]);

  const showPlaceholder = !safeSrc || hasError;

  return (
    <div
      className={`relative overflow-hidden bg-neutral-100 dark:bg-[#1E293B] group ${aspectRatioClass} ${className}`}
      onClick={showPlaceholder ? undefined : onPreview}
      role={!showPlaceholder && onPreview ? 'button' : undefined}
      tabIndex={!showPlaceholder && onPreview ? 0 : undefined}
      aria-label={!showPlaceholder && onPreview ? `View enlarged photo of ${alt}` : alt}
      onKeyDown={(e) => {
        if (!showPlaceholder && onPreview && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onPreview();
        }
      }}
    >
      {/* Skeleton Loading State */}
      {!showPlaceholder && !loaded && (
        <div className="absolute inset-0 bg-neutral-200 dark:bg-[#334155] animate-pulse flex items-center justify-center">
          <Camera className="w-6 h-6 text-neutral-400 dark:text-neutral-500 animate-bounce" />
        </div>
      )}

      {/* Clean Named Placeholder when no accurate image is available (never shows another monument) */}
      {showPlaceholder ? (
        <div className="absolute inset-0 bg-gradient-to-br from-[#176B58]/15 via-[#176B58]/10 to-slate-900/20 dark:from-[#176B58]/30 dark:via-[#1E293B] dark:to-[#0F172A] flex flex-col items-center justify-center p-4 text-center">
          <div className="w-10 h-10 rounded-full bg-[#176B58]/15 dark:bg-emerald-500/20 flex items-center justify-center mb-2">
            <MapPin className="w-5 h-5 text-[#176B58] dark:text-emerald-400" />
          </div>
          <p className="text-sm font-semibold text-[#182220] dark:text-neutral-100 line-clamp-2 max-w-[85%]">
            {alt}
          </p>
          <span className="text-[11px] text-[#5C636A] dark:text-neutral-400 mt-0.5 line-clamp-1">
            {location || 'Location Preview'}
          </span>
        </div>
      ) : (
        <img
          ref={imgRef}
          src={safeSrc}
          alt={alt}
          loading={loading}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setHasError(true)}
          className={`w-full h-full object-cover transition-all duration-300 group-hover:scale-105 cursor-pointer ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {/* Badges Overlay */}
      <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5 z-10 pointer-events-none">
        {category && (
          <span className="text-[10px] font-semibold tracking-wide bg-[#176B58] text-white px-2 py-0.5 rounded-full shadow-xs">
            {category}
          </span>
        )}
        {badge && (
          <span className="text-[10px] font-semibold tracking-wide bg-black/60 backdrop-blur-xs text-white px-2 py-0.5 rounded-full shadow-xs">
            {badge}
          </span>
        )}
      </div>

      {/* Zoom / Lightbox Prompt Button */}
      {!showPlaceholder && showZoomIcon && onPreview && (
        <div className="absolute bottom-2.5 right-2.5 z-10 opacity-0 group-hover:opacity-100 transition-opacity bg-black/70 hover:bg-black/85 text-white p-1.5 rounded-md backdrop-blur-xs shadow-md">
          <Maximize2 className="w-3.5 h-3.5" />
        </div>
      )}
    </div>
  );
}
