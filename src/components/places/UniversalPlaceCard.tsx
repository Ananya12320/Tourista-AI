import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Compass,
  Loader2,
  MapPin,
  Navigation,
  Utensils,
} from 'lucide-react';
import { geocodeCity, resolvePlaceCard } from '../../services/placeCardService';
import { haversineDistanceKm } from '../../utils/nearbyPlaces';
import {
  GeoCoordinates,
  PlaceCardData,
  buildDirectionsUrl,
  formatDistanceSummary,
} from '../../utils/placeCard';
import {
  isValidPlaceImageUrl,
  lookupKnownPlaceImageUrl,
  normalizeWikimediaImageUrl,
  toCardThumbnailUrl,
} from '../../utils/placeImages';

// Shared session-level GPS state so we ask the browser once and reuse coordinates on every Place Card
let cachedUserCoords: GeoCoordinates | null = null;
let cachedGpsDenied = false;
let gpsRequestPromise: Promise<GeoCoordinates | null> | null = null;

function requestBrowserGpsOnce(): Promise<GeoCoordinates | null> {
  if (cachedUserCoords) return Promise.resolve(cachedUserCoords);
  if (cachedGpsDenied) return Promise.resolve(null);
  if (gpsRequestPromise) return gpsRequestPromise;

  gpsRequestPromise = new Promise((resolve) => {
    try {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        cachedGpsDenied = true;
        resolve(null);
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          cachedUserCoords = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            displayName: 'Your GPS location',
          };
          resolve(cachedUserCoords);
        },
        () => {
          cachedGpsDenied = true;
          resolve(null);
        },
        { enableHighAccuracy: false, timeout: 7000, maximumAge: 600_000 },
      );
    } catch {
      cachedGpsDenied = true;
      resolve(null);
    }
  });

  return gpsRequestPromise;
}

interface UniversalPlaceCardProps {
  placeName: string;
  onNearbyPlaces: (placeName: string) => void;
  onFoodNearMe: (placeName: string) => void;
}

export function UniversalPlaceCard({
  placeName,
  onNearbyPlaces,
  onFoodNearMe,
}: UniversalPlaceCardProps) {
  const [cardData, setCardData] = useState<PlaceCardData | null>(null);
  const [loadingCard, setLoadingCard] = useState(true);
  const [imgError, setImgError] = useState(false);
  const [imgLoading, setImgLoading] = useState(true);

  const [userCoords, setUserCoords] = useState<GeoCoordinates | null>(cachedUserCoords);
  const [gpsUnavailable, setGpsUnavailable] = useState(cachedGpsDenied);
  const [loadingGps, setLoadingGps] = useState(!cachedUserCoords && !cachedGpsDenied);

  const [cityInput, setCityInput] = useState('');
  const [cityLoading, setCityLoading] = useState(false);
  const [cityError, setCityError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingCard(true);
    setImgLoading(true);
    setImgError(false);

    void resolvePlaceCard(placeName)
      .then((resolved) => {
        if (!active) return;
        setCardData(resolved);
        if (!resolved.imageUrl && !lookupKnownPlaceImageUrl(placeName)) {
          setImgLoading(false);
        }
      })
      .catch(() => {
        if (!active) return;
        setCardData({
          placeName,
          displayName: placeName,
          lat: null,
          lng: null,
          imageUrl: lookupKnownPlaceImageUrl(placeName),
          summary: null,
          source: 'fallback',
        });
        setImgLoading(false);
      })
      .finally(() => {
        if (active) setLoadingCard(false);
      });

    return () => {
      active = false;
    };
  }, [placeName]);

  useEffect(() => {
    let active = true;
    if (cachedUserCoords) {
      setUserCoords(cachedUserCoords);
      setLoadingGps(false);
      setGpsUnavailable(false);
      return;
    }

    void requestBrowserGpsOnce().then((coords) => {
      if (!active) return;
      setLoadingGps(false);
      if (coords) {
        setUserCoords(coords);
        setGpsUnavailable(false);
      } else {
        setGpsUnavailable(true);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const currentImgSrc = useMemo(() => {
    const known = lookupKnownPlaceImageUrl(placeName);
    if (known) return toCardThumbnailUrl(known);
    if (cardData?.imageUrl && isValidPlaceImageUrl(cardData.imageUrl)) {
      return toCardThumbnailUrl(normalizeWikimediaImageUrl(cardData.imageUrl));
    }
    return null;
  }, [cardData, placeName]);

  const handleImageError = () => {
    setImgError(true);
    setImgLoading(false);
  };

  const handleCitySubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = cityInput.trim();
    if (!clean) return;
    setCityLoading(true);
    setCityError(null);
    try {
      const coords = await geocodeCity(clean);
      if (coords) {
        cachedUserCoords = coords;
        cachedGpsDenied = false;
        setUserCoords(coords);
        setGpsUnavailable(false);
        setCityError(null);
        setCityInput('');
      } else {
        setCityError('City not found. Try another city name.');
      }
    } catch {
      setCityError('Could not look up city right now.');
    } finally {
      setCityLoading(false);
    }
  };

  const distanceKm = useMemo(
    () =>
      haversineDistanceKm(
        userCoords?.lat,
        userCoords?.lng,
        cardData?.lat,
        cardData?.lng,
      ),
    [userCoords, cardData],
  );

  const resolvedName = cardData?.placeName || placeName;
  const directionsUrl = buildDirectionsUrl(
    cardData?.lat ?? null,
    cardData?.lng ?? null,
    resolvedName,
  );

  return (
    <div className="mb-3.5 rounded-2xl overflow-hidden border border-[#E5E7EB]/80 dark:border-white/15 bg-white/95 dark:bg-[#0F172A]/95 shadow-lg">
      {/* Big Hero Image (full width, height 250px, rounded corners) */}
      <div className="relative w-full h-[250px] overflow-hidden rounded-t-2xl bg-slate-900">
        {(loadingCard || (Boolean(currentImgSrc) && !imgError && imgLoading)) && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-slate-900/75 backdrop-blur-xs text-white">
            <Loader2 className="w-7 h-7 animate-spin text-emerald-400" />
            <span className="text-xs font-medium text-slate-200">
              Loading photo for {placeName}...
            </span>
          </div>
        )}
        {currentImgSrc && !imgError ? (
          <img
            src={currentImgSrc}
            alt={resolvedName}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={() => setImgLoading(false)}
            onError={handleImageError}
            className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-6 text-center bg-gradient-to-br from-[#0F2A24] via-[#122436] to-[#0F172A]">
            <div className="w-11 h-11 rounded-full bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center">
              <MapPin className="w-5 h-5 text-emerald-300" />
            </div>
            <p className="text-base font-bold text-white line-clamp-1">{resolvedName}</p>
            <span className="text-xs text-slate-300">Location Preview</span>
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
      </div>

      {/* Place Info & Actions */}
      <div className="p-4 space-y-3">
        <div className="space-y-1">
          <h3 className="text-xl font-bold tracking-tight text-[#182220] dark:text-white leading-snug">
            {resolvedName}
          </h3>

          {/* Distance line with pin */}
          <div className="flex items-center gap-1.5 text-sm text-[#4B5563] dark:text-slate-200">
            <span aria-hidden="true">📍</span>
            {loadingCard || loadingGps ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#5C636A] dark:text-slate-300">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#176B58] dark:text-emerald-400" />
                Calculating distance...
              </span>
            ) : (
              <span className="font-medium tabular-nums">
                {formatDistanceSummary(distanceKm)}
              </span>
            )}
          </div>

          {/* City input fallback when GPS denied/off */}
          {!loadingGps && gpsUnavailable && (
            <form
              onSubmit={(e) => void handleCitySubmit(e)}
              className="mt-2 pt-2 border-t border-[#E5E7EB]/70 dark:border-white/10 space-y-1.5"
            >
              <label className="block text-xs font-medium text-amber-700 dark:text-amber-300">
                Enter your city to see distance
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={cityInput}
                  onChange={(e) => setCityInput(e.target.value)}
                  placeholder="e.g. Belagavi, Bengaluru, Mumbai..."
                  className="flex-1 min-w-0 min-h-[44px] md:min-h-0 rounded-lg border border-[#E5E7EB] dark:border-white/20 bg-white dark:bg-[#1E293B] px-3 py-1.5 text-base md:text-xs text-[#222222] dark:text-white placeholder:text-[#5C636A] dark:placeholder:text-slate-400 focus:outline-none focus:border-[#176B58]"
                />
                <button
                  type="submit"
                  disabled={cityLoading || !cityInput.trim()}
                  className="inline-flex items-center gap-1 px-3.5 py-2 min-h-[44px] md:min-h-0 rounded-lg text-xs font-semibold bg-[#176B58] hover:bg-[#125647] disabled:opacity-60 text-white transition-colors shrink-0 cursor-pointer"
                >
                  {cityLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <MapPin className="w-3.5 h-3.5" />
                  )}
                  <span>Go</span>
                </button>
              </div>
              {cityError && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400">
                  {cityError}
                </p>
              )}
            </form>
          )}
        </div>

        {/* 3 Action Buttons */}
        <div className="grid grid-cols-1 min-[410px]:grid-cols-3 gap-2 pt-1">
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] md:min-h-0 rounded-lg text-xs font-semibold bg-[#176B58] hover:bg-[#125647] text-white transition-colors"
          >
            <Navigation className="w-3.5 h-3.5 shrink-0" />
            <span>Get Directions</span>
          </a>

          <button
            type="button"
            onClick={() => onNearbyPlaces(resolvedName)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] md:min-h-0 rounded-lg text-xs font-semibold border border-[#E5E7EB] dark:border-white/20 bg-white dark:bg-[#1E293B] hover:bg-[#F7F7F7] dark:hover:bg-[#334155] text-[#222222] dark:text-white transition-colors cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400 shrink-0" />
            <span>Nearby Places</span>
          </button>

          <button
            type="button"
            onClick={() => onFoodNearMe(resolvedName)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] md:min-h-0 rounded-lg text-xs font-semibold border border-[#E5E7EB] dark:border-white/20 bg-white dark:bg-[#1E293B] hover:bg-[#F7F7F7] dark:hover:bg-[#334155] text-[#222222] dark:text-white transition-colors cursor-pointer"
          >
            <Utensils className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>Food Near Me</span>
          </button>
        </div>
      </div>
    </div>
  );
}
