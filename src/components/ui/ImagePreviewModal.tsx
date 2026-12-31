import { useEffect } from 'react';
import { Camera, MapPin, Tag, X } from 'lucide-react';

export interface ImagePreviewData {
  url: string;
  title: string;
  caption?: string;
  location?: string;
  category?: string;
}

interface ImagePreviewModalProps {
  image: ImagePreviewData | null;
  onClose: () => void;
}

export function ImagePreviewModal({ image, onClose }: ImagePreviewModalProps) {
  useEffect(() => {
    if (!image) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [image, onClose]);

  if (!image) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={image.title}
    >
      <div
        className="relative max-w-4xl w-full bg-white dark:bg-[#0F172A] rounded-2xl overflow-hidden shadow-2xl border border-neutral-200 dark:border-neutral-800 flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#1E293B]/70">
          <div className="flex items-center gap-2 min-w-0">
            <Camera className="w-4 h-4 text-[#176B58] dark:text-emerald-400 shrink-0" />
            <h3 className="text-sm sm:text-base font-semibold text-[#222222] dark:text-neutral-100 truncate">
              {image.title}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
            aria-label="Close preview"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Image Display */}
        <div className="relative bg-black flex items-center justify-center overflow-hidden flex-1 min-h-[260px] max-h-[65vh]">
          <img
            src={image.url}
            alt={image.title}
            className="max-h-full max-w-full object-contain select-none"
            referrerPolicy="no-referrer"
          />
        </div>

        {/* Footer with Metadata */}
        <div className="p-4 sm:p-5 border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F172A] space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {image.category && (
              <span className="inline-flex items-center gap-1 font-semibold text-[#176B58] dark:text-emerald-400 bg-[#ECF4F2] dark:bg-[#176B58]/20 px-2.5 py-0.5 rounded-full">
                <Tag className="w-3 h-3" />
                {image.category}
              </span>
            )}
            {image.location && (
              <span className="inline-flex items-center gap-1 text-neutral-600 dark:text-neutral-300">
                <MapPin className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400" />
                {image.location}
              </span>
            )}
          </div>

          {image.caption && (
            <p className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
              {image.caption}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
