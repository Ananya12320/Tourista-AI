import { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  Building2,
  Bus,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  CreditCard,
  Cross,
  Fuel,
  IndianRupee,
  Loader2,
  LocateFixed,
  MapPin,
  MessageSquare,
  Navigation,
  Sparkles,
  Star,
  Utensils,
  Wifi,
  X,
  XCircle,
} from 'lucide-react';
import {
  DEFAULT_STARTING_CITIES,
  LatLng,
  NearbyAttraction,
  NearbyPlacesResult,
  RestaurantInfo,
  haversineDistanceKm,
} from '../../utils/nearbyPlaces';
import { resolveDirectPlaceImageUrl, toCardThumbnailUrl } from '../../utils/placeImages';
import { HiddenGemsSection } from './HiddenGemsSection';

interface PlacePhotoProps {
  city?: string;
  imageUrl?: string;
  alt: string;
  kind?: 'place' | 'restaurant';
  thumbnail?: boolean;
  loading?: 'eager' | 'lazy';
  className?: string;
}

function PlacePhoto({
  city,
  imageUrl,
  alt,
  kind = 'place',
  thumbnail = true,
  loading = 'lazy',
  className = '',
}: PlacePhotoProps) {
  const resolvedSrc = useMemo(() => {
    const direct = resolveDirectPlaceImageUrl(alt, imageUrl, city);
    if (!direct) return null;
    return thumbnail ? toCardThumbnailUrl(direct) : direct;
  }, [alt, imageUrl, city, thumbnail]);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [resolvedSrc]);

  if (!resolvedSrc || hasError) {
    const Icon = kind === 'restaurant' ? Utensils : MapPin;
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center text-center bg-gradient-to-br from-[#0F2A24] via-[#122436] to-[#0F172A] ${
          kind === 'restaurant' ? 'pt-7 pb-2 px-2' : 'p-3'
        }`}
        aria-label={alt}
      >
        <Icon className="w-4 h-4 text-emerald-300/90 mb-1 shrink-0" />
        <p className="text-xs leading-tight font-semibold text-white line-clamp-2 max-w-[92%]">
          {alt}
        </p>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}

interface NearbyPlacesViewProps {
  data: NearbyPlacesResult;
  onAskAi?: (prompt: string) => void;
  onShowTextAnswer?: () => void;
}

type SelectedDetail =
  | { kind: 'place'; item: NearbyAttraction }
  | { kind: 'restaurant'; item: RestaurantInfo }
  | null;

const NEEDS_CONFIG = [
  { key: 'hotels', label: 'Hotels Available', icon: Building2 },
  { key: 'petrolPump', label: 'Petrol Pump', icon: Fuel },
  { key: 'hospital', label: 'Hospital', icon: Cross },
  { key: 'atm', label: 'ATM', icon: CreditCard },
  { key: 'busOrRailway', label: 'Bus / Railway', icon: Bus },
  { key: 'parking', label: 'Parking', icon: Car },
  { key: 'washroom', label: 'Washroom', icon: BadgeCheck },
  { key: 'mobileNetwork', label: 'Mobile Network', icon: Wifi },
] as const;

export function NearbyPlacesView({
  data,
  onAskAi,
  onShowTextAnswer,
}: NearbyPlacesViewProps) {
  const [userCoords, setUserCoords] = useState<LatLng | null>(null);
  const [originLabel, setOriginLabel] = useState<string>('');
  const [locating, setLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [selectedCity, setSelectedCity] = useState<string>('');
  const [customCityInput, setCustomCityInput] = useState<string>('');
  const [selectedDetail, setSelectedDetail] = useState<SelectedDetail>(null);

  const requestGpsLocation = () => {
    try {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setLocationNotice('Location off, please enter your city');
        return;
      }

      setLocating(true);
      setLocationNotice(null);

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLocating(false);
          setUserCoords({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
          setOriginLabel('Your GPS location');
          setSelectedCity('');
          setLocationNotice(null);
        },
        () => {
          setLocating(false);
          setLocationNotice('Location off, please enter your city');
        },
        { enableHighAccuracy: false, timeout: 7000, maximumAge: 300_000 },
      );
    } catch {
      setLocating(false);
      setLocationNotice('Location off, please enter your city');
    }
  };

  useEffect(() => {
    requestGpsLocation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectCity = (cityName: string) => {
    setSelectedCity(cityName);
    const match = DEFAULT_STARTING_CITIES.find(
      (c) => c.name.toLowerCase() === cityName.toLowerCase(),
    );
    if (match) {
      setUserCoords({ lat: match.lat, lng: match.lng });
      setOriginLabel(match.name);
      setLocationNotice(null);
    }
  };

  const handleCustomCitySubmit = () => {
    const clean = customCityInput.trim().toLowerCase();
    if (!clean) return;
    const match = DEFAULT_STARTING_CITIES.find(
      (c) =>
        c.name.toLowerCase().includes(clean) ||
        c.state.toLowerCase().includes(clean),
    );
    if (match) {
      setSelectedCity(match.name);
      setUserCoords({ lat: match.lat, lng: match.lng });
      setOriginLabel(match.name);
      setLocationNotice(null);
      setCustomCityInput('');
    } else {
      setLocationNotice(
        'City not in quick list — please pick the closest city from the dropdown.',
      );
    }
  };

  const mainDistanceKm = useMemo(
    () =>
      haversineDistanceKm(
        userCoords?.lat,
        userCoords?.lng,
        data.mainPlace.lat,
        data.mainPlace.lng,
      ),
    [userCoords, data.mainPlace.lat, data.mainPlace.lng],
  );

  const getItemUserDistance = (lat: number | null, lng: number | null) =>
    haversineDistanceKm(userCoords?.lat, userCoords?.lng, lat, lng);

  return (
    <div className="w-full space-y-5 text-slate-100">
      {/* 1. Main Place Hero Card */}
      <div className="rounded-2xl overflow-hidden bg-[#0F172A]/90 border border-white/15 shadow-2xl">
        <div className="relative h-52 sm:h-64 overflow-hidden bg-slate-900">
          <PlacePhoto
            city={data.mainPlace.region}
            imageUrl={data.mainPlace.imageUrl}
            alt={data.mainPlace.name}
            thumbnail={false}
            loading="eager"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-[#0F172A]/45 to-transparent" />
          <div className="absolute top-3 left-3 flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#176B58]/90 text-white backdrop-blur-md border border-emerald-400/30">
              <Sparkles className="w-3 h-3" />
              Destination Guide
            </span>
          </div>
          {onShowTextAnswer && (
            <button
              type="button"
              onClick={onShowTextAnswer}
              className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-full text-xs font-medium bg-black/55 hover:bg-black/75 text-white border border-white/20 backdrop-blur-md transition-colors cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>AI Text Guide</span>
            </button>
          )}
          <div className="absolute bottom-4 left-4 right-4 space-y-1">
            <h2 className="text-xl sm:text-3xl font-bold text-white tracking-tight drop-shadow-xs">
              {data.mainPlace.name}
              {data.mainPlace.region ? (
                <span className="text-emerald-300 font-semibold text-base sm:text-xl">
                  , {data.mainPlace.region}
                </span>
              ) : null}
            </h2>
            <p className="text-sm text-slate-200 line-clamp-2 max-w-2xl leading-relaxed">
              {data.mainPlace.description}
            </p>
          </div>
        </div>

        {/* Distance & GPS / Starting City Bar */}
        <div className="p-4 bg-[#0B1220]/90 border-t border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0">
                <Navigation className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">
                  Distance from {originLabel || 'your location'}
                </p>
                <p className="text-sm sm:text-base font-bold text-white tabular-nums">
                  {locating
                    ? 'Finding location...'
                    : mainDistanceKm !== null
                      ? `~${mainDistanceKm} km`
                      : '___ km'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-xs text-slate-200">
                <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                Best: {data.mainPlace.bestTimeToVisit}
              </span>
              <button
                type="button"
                onClick={requestGpsLocation}
                disabled={locating}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] md:min-h-0 rounded-lg text-xs font-semibold bg-[#176B58] hover:bg-[#125647] disabled:opacity-60 text-white transition-colors cursor-pointer"
              >
                {locating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LocateFixed className="w-3.5 h-3.5" />
                )}
                <span>Use GPS</span>
              </button>
            </div>
          </div>

          {locationNotice && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-amber-200">
              <span className="text-xs font-semibold shrink-0">
                {locationNotice}
              </span>
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <select
                  value={selectedCity}
                  onChange={(e) => handleSelectCity(e.target.value)}
                  aria-label="Select starting city"
                  className="min-h-[44px] md:min-h-0 bg-[#0F172A] border border-white/20 rounded-lg px-2.5 py-1.5 text-sm md:text-xs text-white focus:outline-none focus:border-emerald-400"
                >
                  <option value="">Select starting city...</option>
                  {DEFAULT_STARTING_CITIES.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}, {c.state}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1.5 min-w-0 flex-1 sm:flex-initial">
                  <input
                    type="text"
                    value={customCityInput}
                    onChange={(e) => setCustomCityInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleCustomCitySubmit();
                      }
                    }}
                    placeholder="Type city..."
                    className="min-h-[44px] md:min-h-0 w-full sm:w-32 bg-[#0F172A] border border-white/20 rounded-lg px-2.5 py-1.5 text-base md:text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-400"
                  />
                  <button
                    type="button"
                    onClick={handleCustomCitySubmit}
                    className="min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
                  >
                    Set
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. Nearby Places Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-400" />
            <span>Nearby Places ({data.nearbyPlaces.length})</span>
          </h3>
          <span className="text-[11px] text-slate-300">
            Click any card for details
          </span>
        </div>

        <div className="grid grid-cols-1 min-[410px]:grid-cols-2 gap-3.5">
          {data.nearbyPlaces.map((place) => {
            const distFromUser = getItemUserDistance(place.lat, place.lng);
            return (
              <button
                key={place.id || place.name}
                type="button"
                onClick={() => setSelectedDetail({ kind: 'place', item: place })}
                className="group text-left rounded-2xl overflow-hidden bg-[#0F172A]/88 border border-white/12 hover:border-emerald-400/55 transition-all shadow-lg flex flex-col cursor-pointer min-w-0"
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-900">
                  <PlacePhoto
                    city={data.mainPlace.name}
                    imageUrl={place.imageUrl}
                    alt={place.name}
                    loading="lazy"
                    thumbnail
                    className="group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/60 text-emerald-300 border border-emerald-400/30 backdrop-blur-md">
                    {place.category}
                  </span>
                  <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#176B58]/95 text-white inline-flex items-center gap-0.5">
                    <IndianRupee className="w-2.5 h-2.5" />
                    {place.entryFeeInr.replace(/^₹/, '')}
                  </span>
                </div>

                <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between w-full min-w-0">
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-white group-hover:text-emerald-300 transition-colors line-clamp-1">
                      {place.name}
                    </p>
                    <p className="text-sm md:text-xs text-slate-300 line-clamp-2 leading-relaxed">
                      {place.description}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-white/10 text-xs text-slate-300">
                    <span className="truncate">
                      From {data.mainPlace.name}:{' '}
                      <strong className="text-white tabular-nums">
                        {place.distanceFromMainKm !== null
                          ? `${place.distanceFromMainKm} km`
                          : 'N/A'}
                      </strong>
                    </span>
                    <span className="truncate text-right">
                      You:{' '}
                      <strong className="text-emerald-300 tabular-nums">
                        {distFromUser !== null ? `${distFromUser} km` : '—'}
                      </strong>
                    </span>
                    <span className="col-span-2 flex items-center gap-1 text-slate-300 truncate">
                      <Calendar className="w-3 h-3 text-emerald-400 shrink-0" />
                      Best: {place.bestTimeToVisit}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Hidden Gems within 10 km */}
      <HiddenGemsSection cityOrPlace={data.mainPlace.name} compact />

      {/* 3. Food & Restaurant Section */}
      {data.restaurants.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Utensils className="w-4 h-4 text-amber-400" />
              <span>Food & Restaurants ({data.restaurants.length})</span>
            </h3>
            <span className="text-xs text-slate-300">Prices in ₹</span>
          </div>

          <div className="grid grid-cols-1 min-[410px]:grid-cols-2 gap-3.5">
            {data.restaurants.map((rest) => (
              <button
                key={rest.id || rest.name}
                type="button"
                onClick={() => setSelectedDetail({ kind: 'restaurant', item: rest })}
                className="group text-left rounded-2xl overflow-hidden bg-[#0F172A]/88 border border-white/12 hover:border-amber-400/50 transition-all shadow-lg flex flex-col sm:flex-row cursor-pointer min-w-0"
              >
                <div className="h-28 sm:h-auto w-full sm:w-28 shrink-0 relative bg-slate-900 overflow-hidden">
                  <PlacePhoto
                    city={data.mainPlace.name}
                    imageUrl={rest.imageUrl}
                    alt={rest.name}
                    kind="restaurant"
                    loading="lazy"
                    thumbnail
                    className="group-hover:scale-105 transition-transform duration-500"
                  />
                  <span
                    className={[
                      'absolute top-2 left-2 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wide text-white',
                      rest.diet === 'Veg'
                        ? 'bg-emerald-600'
                        : rest.diet === 'Non-Veg'
                          ? 'bg-rose-600'
                          : 'bg-amber-600',
                    ].join(' ')}
                  >
                    {rest.diet}
                  </span>
                </div>

                <div className="p-3 flex-1 min-w-0 flex flex-col justify-between gap-1.5 w-full">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-white group-hover:text-amber-300 transition-colors truncate">
                        {rest.name}
                      </p>
                      {rest.rating !== null && (
                        <span className="inline-flex items-center gap-0.5 text-xs font-bold text-amber-300 shrink-0 tabular-nums">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          {rest.rating}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-300 line-clamp-1 mt-0.5">
                      Famous: <span className="text-white">{rest.famousFood}</span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/10 text-xs">
                    <span className="font-semibold text-emerald-300 truncate">
                      {rest.costForTwoInr} for 2
                    </span>
                    <span className="text-slate-400 shrink-0 tabular-nums">
                      {rest.distanceFromMainKm !== null
                        ? `${rest.distanceFromMainKm} km`
                        : 'Nearby'}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 4. Needs Availability Section */}
      <section className="rounded-2xl bg-[#0F172A]/88 border border-white/12 p-4 sm:p-5 space-y-3.5 shadow-xl">
        <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
          <BadgeCheck className="w-4 h-4 text-emerald-400" />
          <span>Needs Availability</span>
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {NEEDS_CONFIG.map(({ key, label, icon: Icon }) => {
            const info = data.needs[key];
            const available = info?.available ?? true;
            return (
              <div
                key={key}
                className="rounded-xl p-3 bg-white/5 border border-white/10 space-y-1.5"
                title={info?.note || undefined}
              >
                <div className="flex items-center justify-between gap-2">
                  <Icon className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span
                    className={[
                      'inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold',
                      available
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300',
                    ].join(' ')}
                  >
                    {available ? (
                      <>
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        Yes
                      </>
                    ) : (
                      <>
                        <XCircle className="w-2.5 h-2.5" />
                        No
                      </>
                    )}
                  </span>
                </div>
                <p className="text-xs font-semibold text-white leading-tight">
                  {label}
                </p>
                {info?.note && (
                  <p className="text-[10px] text-slate-400 line-clamp-1">
                    {info.note}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Full Details Modal */}
      {selectedDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          onClick={() => setSelectedDetail(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-lg rounded-2xl overflow-hidden bg-[#0F172A] border border-white/15 shadow-2xl text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-48 sm:h-56 bg-slate-900 overflow-hidden">
              <PlacePhoto
                city={data.mainPlace.name}
                imageUrl={selectedDetail.item.imageUrl}
                alt={selectedDetail.item.name}
                kind={selectedDetail.kind}
                thumbnail={false}
                loading="eager"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-transparent to-transparent" />
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                aria-label="Close details"
                className="absolute top-3 right-3 p-2 min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 flex items-center justify-center rounded-full bg-black/60 hover:bg-black/80 text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute bottom-3 left-4 right-4">
                <h4 className="text-xl font-bold text-white">
                  {selectedDetail.item.name}
                </h4>
              </div>
            </div>

            {selectedDetail.kind === 'place' ? (
              <div className="p-5 space-y-4">
                <p className="text-sm text-slate-200 leading-relaxed">
                  {selectedDetail.item.description}
                </p>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                    <span className="text-slate-400 block">From {data.mainPlace.name}</span>
                    <strong className="text-white tabular-nums">
                      {selectedDetail.item.distanceFromMainKm !== null
                        ? `${selectedDetail.item.distanceFromMainKm} km`
                        : 'Nearby'}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                    <span className="text-slate-400 block">From your location</span>
                    <strong className="text-emerald-300 tabular-nums">
                      {getItemUserDistance(
                        selectedDetail.item.lat,
                        selectedDetail.item.lng,
                      ) !== null
                        ? `${getItemUserDistance(
                            selectedDetail.item.lat,
                            selectedDetail.item.lng,
                          )} km`
                        : 'Select city / GPS'}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                    <span className="text-slate-400 block">Entry Fee</span>
                    <strong className="text-emerald-300">
                      {selectedDetail.item.entryFeeInr}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                    <span className="text-slate-400 block">Best Time</span>
                    <strong className="text-white">
                      {selectedDetail.item.bestTimeToVisit}
                    </strong>
                  </div>
                </div>

                <div className="space-y-2 text-xs text-slate-300">
                  <p className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Timings: {selectedDetail.item.timings}</span>
                  </p>
                  <p className="flex items-start gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span>Tip: {selectedDetail.item.tips}</span>
                  </p>
                </div>

                <HiddenGemsSection
                  cityOrPlace={selectedDetail.item.name}
                  excludePlaceName={selectedDetail.item.name}
                  compact
                />

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setSelectedDetail(null)}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                  {onAskAi && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = selectedDetail.item.name;
                        setSelectedDetail(null);
                        onAskAi(
                          `Plan a detailed visit guide and budget in INR for ${target} near ${data.mainPlace.name}.`,
                        );
                      }}
                      className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#176B58] hover:bg-[#125647] text-white transition-colors cursor-pointer"
                    >
                      Ask AI for full plan
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-5 space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={[
                      'px-2 py-0.5 rounded-full font-bold text-white',
                      selectedDetail.item.diet === 'Veg'
                        ? 'bg-emerald-600'
                        : selectedDetail.item.diet === 'Non-Veg'
                          ? 'bg-rose-600'
                          : 'bg-amber-600',
                    ].join(' ')}
                  >
                    {selectedDetail.item.diet}
                  </span>
                  {selectedDetail.item.rating !== null && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-semibold">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                      {selectedDetail.item.rating} / 5
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-full bg-white/10 text-emerald-300 font-semibold">
                    {selectedDetail.item.costForTwoInr} for 2
                  </span>
                </div>

                <div className="space-y-2 text-sm text-slate-200">
                  <p>
                    <strong className="text-white">Famous Food:</strong>{' '}
                    {selectedDetail.item.famousFood}
                  </p>
                  <p className="text-xs text-slate-300">
                    <strong className="text-white">Location:</strong>{' '}
                    {selectedDetail.item.address}
                    {selectedDetail.item.distanceFromMainKm !== null
                      ? ` (${selectedDetail.item.distanceFromMainKm} km from ${data.mainPlace.name})`
                      : ''}
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setSelectedDetail(null)}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                  {onAskAi && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = selectedDetail.item.name;
                        setSelectedDetail(null);
                        onAskAi(
                          `Tell me what dishes to try and estimated bill in INR at ${target} in ${data.mainPlace.name}.`,
                        );
                      }}
                      className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#176B58] hover:bg-[#125647] text-white transition-colors cursor-pointer"
                    >
                      Ask AI about menu
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
