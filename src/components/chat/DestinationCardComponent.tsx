import { useState } from 'react';
import {
  Bookmark,
  Calendar,
  Compass,
  DollarSign,
  Eye,
  Images,
  MapPin,
  Sparkles,
  X,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { SafeImage } from '../ui/SafeImage';
import { ImagePreviewData, ImagePreviewModal } from '../ui/ImagePreviewModal';
import { HiddenGemsSection } from '../places/HiddenGemsSection';
import { useLanguage } from '../../contexts/LanguageContext';

export interface DestinationCardData {
  id: string;
  name: string;
  location: string;
  category: string;
  badge?: string;
  description: string;
  bestTimeToVisit: string;
  estimatedBudget: string;
  popularActivities: string[];
  imageUrl?: string;
  gallery?: {
    id: string;
    url: string;
    title: string;
    caption: string;
    tag: string;
  }[];
}

interface DestinationCardProps {
  destination: DestinationCardData;
  onSave?: (dest: DestinationCardData) => void;
  onAddToTrip?: (dest: DestinationCardData) => void;
  onAskAbout?: (dest: DestinationCardData) => void;
}

export function DestinationCardComponent({
  destination,
  onSave,
  onAddToTrip,
  onAskAbout,
}: DestinationCardProps) {
  const { t } = useLanguage();
  const [saved, setSaved] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState<ImagePreviewData | null>(null);
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(0);

  const photos = destination.gallery && destination.gallery.length > 0
    ? destination.gallery
    : destination.imageUrl
      ? [
          {
            id: 'main',
            url: destination.imageUrl,
            title: destination.name,
            caption: destination.description,
            tag: destination.category,
          },
        ]
      : [];

  const activePhoto = photos[selectedPhotoIndex] || photos[0];

  const handleSaveToggle = () => {
    setSaved((prev) => !prev);
    if (onSave) onSave(destination);
  };

  const handleOpenPreview = (photo: { url: string; title: string; caption?: string }) => {
    setPreviewImage({
      url: photo.url,
      title: photo.title || destination.name,
      caption: photo.caption || destination.description,
      location: destination.location,
      category: destination.category,
    });
  };

  return (
    <>
      <div className="border border-neutral-200 dark:border-neutral-800 rounded-2xl bg-white dark:bg-[#1E293B] overflow-hidden shadow-xs hover:border-[#176B58]/50 dark:hover:border-emerald-500/50 transition-all flex flex-col justify-between my-3 max-w-lg w-full">
        {/* Main Photograph with SafeImage */}
        {activePhoto && (
          <div className="relative">
            <SafeImage
              src={activePhoto.url}
              alt={activePhoto.title || destination.name}
              aspectRatioClass="aspect-[16/10]"
              category={destination.category}
              badge={destination.badge}
              onPreview={() => handleOpenPreview(activePhoto)}
            />

            {/* Gallery Thumbnails Strip if multiple photos */}
            {photos.length > 1 && (
              <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between pointer-events-none">
                <div className="flex gap-1.5 pointer-events-auto bg-black/60 backdrop-blur-xs p-1 rounded-lg">
                  {photos.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPhotoIndex(idx)}
                      className={`h-8 w-11 rounded overflow-hidden border transition-all ${
                        selectedPhotoIndex === idx
                          ? 'border-white scale-105'
                          : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={p.url}
                        alt={p.title}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenPreview(activePhoto)}
                  className="pointer-events-auto text-[11px] font-medium text-white bg-black/60 backdrop-blur-xs px-2.5 py-1 rounded-md hover:bg-black/80 transition-colors flex items-center gap-1"
                >
                  <Images className="w-3 h-3" />
                  <span>Gallery</span>
                </button>
              </div>
            )}
          </div>
        )}

        <div className="p-4 sm:p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base sm:text-lg font-semibold text-[#222222] dark:text-neutral-100">
                {destination.name}
              </h3>
              <p className="text-xs text-[#5C636A] dark:text-neutral-400 flex items-center gap-1 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400 shrink-0" />
                <span>{destination.location}</span>
              </p>
            </div>

            {!activePhoto && (
              <span className="text-xs font-medium text-[#176B58] dark:text-emerald-400 bg-[#ECF4F2] dark:bg-[#176B58]/20 px-2.5 py-1 rounded-md">
                {destination.category}
              </span>
            )}
          </div>

          <p className="text-sm md:text-sm text-[#5C636A] dark:text-neutral-300 leading-relaxed line-clamp-3">
            {destination.description}
          </p>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800 text-xs text-[#5C636A] dark:text-neutral-400">
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400 shrink-0" />
              <span className="truncate">{destination.bestTimeToVisit}</span>
            </div>
            <div className="flex items-center gap-1.5 tabular-nums font-medium text-[#222222] dark:text-neutral-200">
              <DollarSign className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400 shrink-0" />
              <span className="truncate">{destination.estimatedBudget}</span>
            </div>
          </div>

          {destination.popularActivities.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-[#5C636A] dark:text-neutral-400 uppercase tracking-wider">
                {t('popularAttractions') || 'Top Attractions & Activities'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {destination.popularActivities.map((act) => (
                  <span
                    key={act}
                    className="text-[11px] bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 px-2 py-0.5 rounded-md"
                  >
                    {act}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-3.5 sm:px-5 py-3 bg-neutral-50/70 dark:bg-[#0F172A]/70 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Eye className="w-3.5 h-3.5" />}
            onClick={() => setDetailsOpen(true)}
          >
            Details
          </Button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveToggle}
              aria-label="Save destination"
              className={`min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 flex items-center justify-center p-2 rounded-lg border transition-colors ${
                saved
                  ? 'bg-[#176B58] text-white border-transparent'
                  : 'bg-white dark:bg-neutral-800 text-[#5C636A] dark:text-neutral-300 border-neutral-200 dark:border-neutral-700 hover:text-[#222222] dark:hover:text-white'
              }`}
              title="Save Destination"
            >
              <Bookmark className="w-4 h-4" />
            </button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Sparkles className="w-3.5 h-3.5" />}
              onClick={() => {
                if (onAskAbout) onAskAbout(destination);
              }}
            >
              Plan Trip
            </Button>
          </div>
        </div>
      </div>

      {/* Details Modal */}
      {detailsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#1E293B] border border-neutral-200 dark:border-neutral-800 rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setDetailsOpen(false)}
              aria-label="Close details"
              className="absolute right-3 top-3 min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 flex items-center justify-center p-1.5 rounded-lg text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-xl font-semibold text-[#222222] dark:text-neutral-100">
              {destination.name}
            </h2>
            <p className="text-xs text-[#5C636A] dark:text-neutral-400 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400" />
              <span>{destination.location}</span>
            </p>

            {activePhoto && (
              <div className="rounded-xl overflow-hidden cursor-pointer">
                <SafeImage
                  src={activePhoto.url}
                  alt={activePhoto.title}
                  aspectRatioClass="aspect-video"
                  category={destination.category}
                  badge={destination.badge}
                  onPreview={() => {
                    setDetailsOpen(false);
                    handleOpenPreview(activePhoto);
                  }}
                />
              </div>
            )}

            <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
              {destination.description}
            </p>

            <div className="grid grid-cols-2 gap-4 py-3 border-y border-neutral-200 dark:border-neutral-800 text-xs">
              <div>
                <p className="font-semibold text-neutral-500 dark:text-neutral-400">
                  Best Time to Visit
                </p>
                <p className="text-neutral-800 dark:text-neutral-200 mt-0.5">
                  {destination.bestTimeToVisit}
                </p>
              </div>
              <div>
                <p className="font-semibold text-neutral-500 dark:text-neutral-400">
                  Estimated Budget
                </p>
                <p className="text-neutral-800 dark:text-neutral-200 mt-0.5">
                  {destination.estimatedBudget}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                Recommended Activities
              </p>
              <ul className="space-y-1 text-xs text-neutral-800 dark:text-neutral-200">
                {destination.popularActivities.map((act) => (
                  <li key={act} className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#176B58] dark:bg-emerald-400" />
                    <span>{act}</span>
                  </li>
                ))}
              </ul>
            </div>

            <HiddenGemsSection
              cityOrPlace={destination.location || destination.name}
              excludePlaceName={destination.name}
              compact
            />

            <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-end gap-3">
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  setDetailsOpen(false);
                  handleSaveToggle();
                }}
              >
                {saved ? 'Saved' : 'Save Destination'}
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={() => {
                  setDetailsOpen(false);
                  if (onAddToTrip) onAddToTrip(destination);
                }}
              >
                Add to Trip Planner
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      <ImagePreviewModal
        image={previewImage}
        onClose={() => setPreviewImage(null)}
      />
    </>
  );
}
