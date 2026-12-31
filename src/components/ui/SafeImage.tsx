import { useState } from 'react';
import { Camera, ImageOff, Maximize2 } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  aspectRatioClass?: string;
  badge?: string;
  category?: string;
  showZoomIcon?: boolean;
  onPreview?: () => void;
}

export function SafeImage({
  src,
  alt,
  className = '',
  aspectRatioClass = 'aspect-[16/10]',
  badge,
  category,
  showZoomIcon = true,
  onPreview,
}: SafeImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  return (
    <div
      className={`relative overflow-hidden bg-neutral-100 dark:bg-[#1E293B] group ${aspectRatioClass} ${className}`}
      onClick={onPreview}
      role={onPreview ? 'button' : undefined}
      tabIndex={onPreview ? 0 : undefined}
      aria-label={onPreview ? `View enlarged photo of ${alt}` : alt}
      onKeyDown={(e) => {
        if (onPreview && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onPreview();
        }
      }}
    >
      {/* Skeleton Loading State */}
      {!loaded && !hasError && (
        <div className="absolute inset-0 bg-neutral-200 dark:bg-[#334155] animate-pulse flex items-center justify-center">
          <Camera className="w-6 h-6 text-neutral-400 dark:text-neutral-500 animate-bounce" />
        </div>
      )}

      {/* Styled Fallback if image fails to load */}
      {hasError ? (
        <div className="absolute inset-0 bg-gradient-to-br from-[#176B58]/10 to-[#176B58]/25 dark:from-[#176B58]/20 dark:to-neutral-900 flex flex-col items-center justify-center p-4 text-center">
          <ImageOff className="w-8 h-8 text-[#176B58] dark:text-emerald-400 mb-2 opacity-75" />
          <p className="text-xs font-semibold text-[#222222] dark:text-neutral-200 line-clamp-1">
            {alt}
          </p>
          <span className="text-[10px] text-[#5C636A] dark:text-neutral-400 mt-0.5">
            Travel Photograph Preview
          </span>
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          loading="lazy"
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
      {showZoomIcon && onPreview && (
        <div className="absolute bottom-2.5 right-2.5 z-10 opacity-0 group-hover:opacity-100 transition-opacity bg-black/70 hover:bg-black/85 text-white p-1.5 rounded-md backdrop-blur-xs shadow-md">
          <Maximize2 className="w-3.5 h-3.5" />
        </div>
      )}
    </div>
  );
}
