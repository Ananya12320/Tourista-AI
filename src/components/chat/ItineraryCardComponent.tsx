import { useState } from 'react';
import {
  Briefcase,
  Calendar,
  Camera,
  Check,
  Download,
  MapPin,
  Share2,
  Sparkles,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { SafeImage } from '../ui/SafeImage';
import { ImagePreviewData, ImagePreviewModal } from '../ui/ImagePreviewModal';
import { TRAVEL_CATALOG } from '../../data/travelCatalog';

export interface ItineraryDay {
  dayNumber: number;
  title: string;
  morning: string;
  afternoon: string;
  evening: string;
  diningSuggestion?: string;
  attractionName?: string;
  attractionImage?: string;
}

export interface ItineraryData {
  tripTitle: string;
  destination: string;
  durationDays: number;
  estimatedBudget: string;
  coverImage?: string;
  days: ItineraryDay[];
}

interface ItineraryCardProps {
  itinerary: ItineraryData;
  onSaveToTrips?: (itinerary: ItineraryData) => void;
}

export function ItineraryCardComponent({
  itinerary,
  onSaveToTrips,
}: ItineraryCardProps) {
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [previewImage, setPreviewImage] = useState<ImagePreviewData | null>(null);

  // Look up destination in catalog if coverImage is not explicitly set
  const matchedDest = TRAVEL_CATALOG.find(
    (d) =>
      itinerary.destination.toLowerCase().includes(d.id.toLowerCase()) ||
      d.name.toLowerCase().includes(itinerary.destination.toLowerCase()),
  );

  const heroImage = itinerary.coverImage || matchedDest?.imageUrl;

  const handleSave = () => {
    setSaved(true);
    if (onSaveToTrips) onSaveToTrips(itinerary);
  };

  const handleExport = () => {
    const text = [
      `# ${itinerary.tripTitle}`,
      `Destination: ${itinerary.destination} (${itinerary.durationDays} Days)`,
      `Estimated Budget: ${itinerary.estimatedBudget}`,
      '',
      ...itinerary.days.map(
        (d) =>
          `## Day ${d.dayNumber}: ${d.title}\n- Morning: ${d.morning}\n- Afternoon: ${d.afternoon}\n- Evening: ${d.evening}\n- Dining: ${d.diningSuggestion || 'N/A'}\n`,
      ),
    ].join('\n');

    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${itinerary.tripTitle.replace(/\s+/g, '_')}_Itinerary.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(
        `Check out my AI travel itinerary for ${itinerary.destination}: ${itinerary.tripTitle}`,
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <>
      <div className="border border-neutral-200 dark:border-neutral-800 rounded-2xl bg-white dark:bg-[#1E293B] overflow-hidden shadow-sm my-4 max-w-xl w-full">
        {/* Cover Photograph Header */}
        {heroImage && (
          <div className="relative">
            <SafeImage
              src={heroImage}
              alt={itinerary.tripTitle}
              aspectRatioClass="aspect-[16/8]"
              category={matchedDest?.category}
              badge={matchedDest?.badge || `${itinerary.durationDays} Days Plan`}
              onPreview={() =>
                setPreviewImage({
                  url: heroImage,
                  title: itinerary.tripTitle,
                  caption: `Curated AI travel itinerary for ${itinerary.destination}.`,
                  location: itinerary.destination,
                  category: matchedDest?.category,
                })
              }
            />
          </div>
        )}

        <div className="bg-[#176B58] text-white p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs bg-white/20 text-white px-2.5 py-1 rounded-md font-medium">
              AI Curated Itinerary
            </span>
            <span className="text-xs text-white/95 tabular-nums">
              {itinerary.durationDays} Days · {itinerary.estimatedBudget}
            </span>
          </div>
          <h3 className="text-lg font-semibold tracking-tight">
            {itinerary.tripTitle}
          </h3>
          <p className="text-xs text-white/80 flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5" />
            <span>{itinerary.destination}</span>
          </p>
        </div>

        <div className="p-5 space-y-6">
          <div className="space-y-5">
            {itinerary.days.map((day) => {
              // Day highlight photo if available from catalog
              const dayPhoto =
                day.attractionImage ||
                (matchedDest && matchedDest.gallery.length > 0
                  ? matchedDest.gallery[(day.dayNumber - 1) % matchedDest.gallery.length]
                  : null);

              return (
                <div
                  key={day.dayNumber}
                  className="border-l-2 border-[#176B58] dark:border-emerald-500 pl-4 space-y-2.5 relative"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-[#222222] dark:text-neutral-100">
                      Day {day.dayNumber}: {day.title}
                    </h4>
                  </div>

                  {/* Day attraction photography preview badge */}
                  {dayPhoto && (
                    <div
                      className="inline-flex items-center gap-2 p-1.5 pr-3 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-xs text-neutral-700 dark:text-neutral-300 cursor-pointer hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
                      onClick={() =>
                        setPreviewImage({
                          url: typeof dayPhoto === 'string' ? dayPhoto : dayPhoto.url,
                          title: typeof dayPhoto === 'string' ? day.title : dayPhoto.title,
                          caption:
                            typeof dayPhoto === 'string'
                              ? `Day ${day.dayNumber} highlight for ${itinerary.destination}`
                              : dayPhoto.caption,
                          location: itinerary.destination,
                          category: 'Attraction Highlight',
                        })
                      }
                    >
                      <img
                        src={typeof dayPhoto === 'string' ? dayPhoto : dayPhoto.url}
                        alt={day.title}
                        className="w-7 h-7 rounded object-cover"
                        referrerPolicy="no-referrer"
                      />
                      <span className="font-medium truncate max-w-[200px]">
                        {typeof dayPhoto === 'string'
                          ? day.attractionName || 'Scenic Highlight'
                          : dayPhoto.title}
                      </span>
                      <Camera className="w-3 h-3 text-[#176B58] dark:text-emerald-400 shrink-0 ml-auto" />
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-2 text-xs text-[#5C636A] dark:text-neutral-300">
                    <div>
                      <span className="font-semibold text-[#176B58] dark:text-emerald-400">
                        Morning:
                      </span>{' '}
                      {day.morning}
                    </div>
                    <div>
                      <span className="font-semibold text-[#176B58] dark:text-emerald-400">
                        Afternoon:
                      </span>{' '}
                      {day.afternoon}
                    </div>
                    <div>
                      <span className="font-semibold text-[#176B58] dark:text-emerald-400">
                        Evening:
                      </span>{' '}
                      {day.evening}
                    </div>
                    {day.diningSuggestion && (
                      <div>
                        <span className="font-semibold text-[#176B58] dark:text-emerald-400">
                          Dining:
                        </span>{' '}
                        {day.diningSuggestion}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Controls */}
        <div className="px-5 py-3.5 bg-neutral-50/70 dark:bg-[#0F172A]/70 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Briefcase className="w-3.5 h-3.5" />}
              onClick={handleSave}
            >
              {saved ? 'Saved to My Trips' : 'Add to My Trips'}
            </Button>
            {saved && (
              <span className="text-xs text-[#176B58] dark:text-emerald-400 flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> Saved
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Download className="w-3.5 h-3.5" />}
              onClick={handleExport}
            >
              Export
            </Button>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={
                copied ? (
                  <Check className="w-3.5 h-3.5 text-[#176B58]" />
                ) : (
                  <Share2 className="w-3.5 h-3.5" />
                )
              }
              onClick={() => void handleShare()}
            >
              {copied ? 'Copied' : 'Share'}
            </Button>
          </div>
        </div>
      </div>

      {/* Lightbox Modal */}
      <ImagePreviewModal
        image={previewImage}
        onClose={() => setPreviewImage(null)}
      />
    </>
  );
}
