import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Compass,
  LogIn,
  MapPin,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorBanner } from '../components/ui/ErrorState';
import { SkeletonBlock } from '../components/ui/LoadingState';
import { SafeImage } from '../components/ui/SafeImage';
import { ImagePreviewData, ImagePreviewModal } from '../components/ui/ImagePreviewModal';
import {
  deleteSavedPlace,
  listSavedPlaces,
} from '../services/mongoService';
import { SavedPlace } from '../types';
import { resolveDirectPlaceImageUrl } from '../utils/placeImages';

export function SavedPlacesPage() {
  const navigate = useNavigate();
  const { user, signingIn, exitGuestToLogin } = useAuth();

  const [places, setPlaces] = useState<SavedPlace[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<ImagePreviewData | null>(null);

  useEffect(() => {
    if (!user) {
      setPlaces([]);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);
    void listSavedPlaces()
      .then((items) => {
        if (active) setPlaces(items);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load saved places.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  const handleDelete = async (placeId: string) => {
    setDeletingId(placeId);
    setError(null);
    try {
      await deleteSavedPlace(placeId);
      setPlaces((prev) => prev.filter((p) => p.id !== placeId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete saved place.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-3.5 sm:px-4 lg:px-8 py-5 sm:py-8 bg-neutral-50/50 dark:bg-[#0F172A] text-[#222222] dark:text-neutral-100">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#222222] dark:text-neutral-100">
              Saved Places & Recommendations
            </h1>
            <p className="mt-1 text-sm text-[#5C636A] dark:text-neutral-400">
              Pin your favorite restaurants, hotels, and landmarks discovered during AI planning.
            </p>
          </div>

          {user && places.length > 0 && (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Compass className="w-4 h-4" />}
              onClick={() => navigate('/discover')}
            >
              Explore More
            </Button>
          )}
        </div>

        {error && (
          <ErrorBanner
            title="Saved places error"
            message={error}
            onDismiss={() => setError(null)}
          />
        )}

        {!user ? (
          <EmptyState
            icon={<Bookmark className="w-5 h-5" />}
            title="Sign in to view saved places"
            description="Your pinned travel recommendations and favorites are saved securely per account."
            action={
              <Button
                variant="primary"
                size="md"
                loading={signingIn}
                leftIcon={<LogIn className="w-4 h-4" />}
                onClick={exitGuestToLogin}
              >
                Sign In
              </Button>
            }
          />
        ) : loading ? (
          <div className="grid grid-cols-1 min-[410px]:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            <SkeletonBlock lines={4} />
            <SkeletonBlock lines={4} />
            <SkeletonBlock lines={4} />
          </div>
        ) : places.length === 0 ? (
          <EmptyState
            icon={<Bookmark className="w-5 h-5" />}
            title="No saved places yet"
            description="When chatting with TOURISTA AI, ask for specific restaurants or sights and save them to your collection."
            action={
              <Button
                variant="primary"
                size="md"
                leftIcon={<Compass className="w-4 h-4" />}
                onClick={() => navigate('/discover')}
              >
                Explore Destinations
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 min-[410px]:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {places.map((place) => {
              const ownImage = resolveDirectPlaceImageUrl(
                place.name,
                place.imageUrl,
                place.city || place.location,
              );

              return (
                <div
                  key={place.id}
                  className="flex flex-col justify-between rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1E293B] overflow-hidden shadow-xs hover:border-[#176B58]/50 dark:hover:border-emerald-500/50 transition-all min-w-0"
                >
                  <SafeImage
                    src={ownImage}
                    alt={place.name}
                    location={place.location || place.city}
                    aspectRatioClass="aspect-[16/10]"
                    category={place.category}
                    onPreview={
                      ownImage
                        ? () =>
                            setPreviewImage({
                              url: ownImage,
                              title: place.name,
                              caption: place.notes || `${place.name} saved highlight`,
                              location: place.location || place.city,
                              category: place.category,
                            })
                        : undefined
                    }
                  />

                  <div className="p-4 space-y-2 flex-1 min-w-0">
                    <h2 className="text-base font-semibold text-[#222222] dark:text-neutral-100 line-clamp-1">
                      {place.name}
                    </h2>
                    {(place.location || place.city) && (
                      <p className="text-xs text-[#5C636A] dark:text-neutral-400 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400 shrink-0" />
                        <span className="truncate">{place.location || place.city}</span>
                      </p>
                    )}
                    {place.notes && (
                      <p className="text-sm md:text-xs text-[#5C636A] dark:text-neutral-300 line-clamp-2 leading-relaxed">
                        {place.notes}
                      </p>
                    )}
                  </div>

                  <div className="px-4 py-3 bg-neutral-50/70 dark:bg-[#0F172A]/70 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={deletingId === place.id}
                      leftIcon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                      onClick={() => void handleDelete(place.id)}
                    >
                      Remove
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<Sparkles className="w-3.5 h-3.5" />}
                      onClick={() =>
                        navigate('/', {
                          state: {
                            initialPrompt: `Tell me about ${place.name}${place.location ? ` in ${place.location}` : ''}, best time to visit, and nearby sights.`,
                          },
                        })
                      }
                    >
                      Plan Visit
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ImagePreviewModal
        image={previewImage}
        onClose={() => setPreviewImage(null)}
      />
    </div>
  );
}
