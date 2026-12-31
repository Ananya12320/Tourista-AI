import { useState } from 'react';
import { Bookmark, Check, Clock, Compass, Lightbulb, MapPin, Plus } from 'lucide-react';
import type { CrowdLevel } from '../../types';
import { getCrowdBadgeStyle } from '../../utils/hiddenGems';
import { SafeImage } from '../ui/SafeImage';

export interface HiddenGemItem {
  mongoId?: string;
  name: string;
  city: string;
  location?: string;
  type?: string;
  description?: string;
  bestTime?: string;
  bestTimeToVisit?: string;
  bestSeason?: string;
  crowdLevel?: CrowdLevel;
  localTip?: string;
  distanceKm?: number;
  imageUrl?: string;
}

interface HiddenGemCardProps {
  gem: HiddenGemItem;
  compact?: boolean;
  onSave?: (gem: HiddenGemItem) => Promise<void> | void;
  onAddToTrip?: (gem: HiddenGemItem) => void;
}

export function HiddenGemCard({
  gem,
  compact = false,
  onSave,
  onAddToTrip,
}: HiddenGemCardProps) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const crowd = getCrowdBadgeStyle(gem.crowdLevel ?? 'Low');

  const handleSave = async () => {
    if (!onSave || saving) return;
    setSaving(true);
    try {
      await onSave(gem);
      setSaved(true);
    } catch {
      // Handled by caller toast/notice if needed
    } finally {
      setSaving(false);
    }
  };

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1E293B] overflow-hidden shadow-xs hover:border-[#176B58]/50 dark:hover:border-emerald-500/50 transition-all min-w-0">
      <div className="relative">
        <SafeImage
          src={gem.imageUrl}
          alt={gem.name}
          location={gem.city || gem.location}
          aspectRatioClass={compact ? 'aspect-[16/9]' : 'aspect-[16/10]'}
          category="Hidden Gem"
          loading="lazy"
        />
        <span
          className={`absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border backdrop-blur-md bg-white/95 dark:bg-[#0F172A]/95 whitespace-nowrap shadow-xs ${crowd.textClass} ${crowd.borderClass}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${crowd.dotClass}`} aria-hidden="true" />
          {crowd.label}
        </span>
      </div>

      <div className={`${compact ? 'p-3.5 space-y-2' : 'p-4 space-y-2.5'} flex-1 flex flex-col justify-between min-w-0`}>
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className={`${compact ? 'text-sm' : 'text-base'} font-semibold text-[#222222] dark:text-neutral-100 line-clamp-1`}>
              {gem.name}
            </h3>
            {typeof gem.distanceKm === 'number' && gem.distanceKm > 0 && (
              <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium text-[#176B58] dark:text-emerald-300 bg-[#ECF4F2] dark:bg-emerald-950/50 px-2 py-0.5 rounded-md tabular-nums">
                <MapPin className="w-3 h-3" />
                {gem.distanceKm.toFixed(1)} km
              </span>
            )}
          </div>

          <p className="text-xs text-[#5C636A] dark:text-neutral-400 flex items-center gap-1 truncate">
            <Compass className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400 shrink-0" />
            <span className="truncate">{gem.city}</span>
          </p>

          {(gem.bestTimeToVisit || gem.bestTime) && (
            <p className="text-xs text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400 shrink-0" />
              <span className="truncate">Best: {gem.bestTimeToVisit || gem.bestTime}</span>
            </p>
          )}

          {gem.localTip && (
            <div className="flex items-start gap-1.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/25 border border-amber-200/70 dark:border-amber-800/40 px-2.5 py-2 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
              <Lightbulb className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span className="line-clamp-2">{gem.localTip}</span>
            </div>
          )}
        </div>
      </div>

      <div className="px-3.5 py-2.5 bg-neutral-50/80 dark:bg-[#0F172A]/70 border-t border-neutral-200 dark:border-neutral-800 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving || !onSave}
          className={`min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-60 ${
            saved
              ? 'bg-[#176B58] text-white border-transparent'
              : 'bg-white dark:bg-[#1E293B] text-[#222222] dark:text-neutral-100 border-neutral-200 dark:border-neutral-700 hover:border-[#176B58]'
          }`}
        >
          {saved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
          <span>{saved ? 'Saved' : saving ? 'Saving...' : 'Save'}</span>
        </button>

        <button
          type="button"
          onClick={() => onAddToTrip?.(gem)}
          className="min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold bg-[#176B58] hover:bg-[#135949] text-white transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add to Trip</span>
        </button>
      </div>
    </article>
  );
}
