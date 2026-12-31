import { useState } from 'react';
import { Camera, ChevronRight, Eye, MapPin, Sparkles } from 'lucide-react';
import { CatalogDestination, GalleryPhoto } from '../../data/travelCatalog';
import { SafeImage } from '../ui/SafeImage';
import { ImagePreviewData, ImagePreviewModal } from '../ui/ImagePreviewModal';
import { Button } from '../ui/Button';

interface DestinationGalleryComponentProps {
  destination: CatalogDestination;
  onPlanTrip?: (destinationName: string) => void;
}

export function DestinationGalleryComponent({
  destination,
  onPlanTrip,
}: DestinationGalleryComponentProps) {
  const [previewImage, setPreviewImage] = useState<ImagePreviewData | null>(null);

  const handleOpenPhoto = (photo: GalleryPhoto) => {
    setPreviewImage({
      url: photo.url,
      title: `${destination.name} - ${photo.title}`,
      caption: photo.caption,
      location: destination.location,
      category: photo.tag || destination.category,
    });
  };

  return (
    <>
      <div className="border border-neutral-200 dark:border-neutral-800 rounded-2xl bg-white dark:bg-[#1E293B] overflow-hidden shadow-xs my-3 max-w-lg w-full">
        {/* Header */}
        <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#ECF4F2] dark:bg-[#176B58]/20 flex items-center justify-center text-[#176B58] dark:text-emerald-400">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-[#222222] dark:text-neutral-100">
                {destination.name} Gallery
              </h4>
              <p className="text-[11px] text-[#5C636A] dark:text-neutral-400 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-[#176B58] dark:text-emerald-400" />
                <span>{destination.location}</span>
              </p>
            </div>
          </div>

          <span className="text-[11px] font-semibold text-[#176B58] dark:text-emerald-400 bg-[#ECF4F2] dark:bg-[#176B58]/20 px-2 py-0.5 rounded-full">
            {destination.category}
          </span>
        </div>

        {/* Hero Image */}
        <div className="relative">
          <SafeImage
            src={destination.imageUrl}
            alt={destination.name}
            aspectRatioClass="aspect-[16/9]"
            badge={destination.badge}
            onPreview={() =>
              setPreviewImage({
                url: destination.imageUrl,
                title: destination.name,
                caption: destination.description,
                location: destination.location,
                category: destination.category,
              })
            }
          />
        </div>

        {/* Gallery Grid */}
        {destination.gallery && destination.gallery.length > 0 && (
          <div className="p-4 space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5C636A] dark:text-neutral-400">
              Featured Views & Attractions
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {destination.gallery.map((photo) => (
                <div
                  key={photo.id}
                  onClick={() => handleOpenPhoto(photo)}
                  className="group relative rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 cursor-pointer"
                >
                  <img
                    src={photo.url}
                    alt={photo.title}
                    className="w-full h-24 object-cover group-hover:scale-105 transition-transform duration-200"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent p-2 flex flex-col justify-end">
                    <span className="text-[10px] text-white/90 font-medium truncate">
                      {photo.title}
                    </span>
                    <span className="text-[9px] text-emerald-300 truncate">
                      {photo.tag}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-4 py-3 bg-neutral-50/70 dark:bg-[#0F172A]/70 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2">
          <span className="text-xs text-[#5C636A] dark:text-neutral-400">
            {destination.bestTimeToVisit}
          </span>

          <Button
            variant="primary"
            size="sm"
            leftIcon={<Sparkles className="w-3.5 h-3.5" />}
            onClick={() => onPlanTrip && onPlanTrip(destination.name)}
          >
            Plan Itinerary
          </Button>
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
