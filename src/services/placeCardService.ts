import {
  GeoCoordinates,
  PlaceCardData,
} from '../utils/placeCard';
import {
  CLIENT_CACHE_TTL_MS,
  getCachedValue,
  setCachedValue,
} from '../utils/clientCache';

export async function resolvePlaceCard(placeName: string): Promise<PlaceCardData> {
  const clean = placeName.trim();
  const key = clean.toLowerCase();
  const cached = getCachedValue<PlaceCardData>('place_card', key, CLIENT_CACHE_TTL_MS);
  if (cached) return cached;

  const fallback: PlaceCardData = {
    placeName: clean,
    displayName: clean,
    lat: null,
    lng: null,
    imageUrl: null,
    summary: null,
    source: 'fallback',
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const resp = await fetch('/api/place-resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ placeName: clean }),
        signal: controller.signal,
      });
      if (!resp.ok) return fallback;
      const json = (await resp.json()) as { found?: boolean; data?: PlaceCardData };
      if (json?.found && json.data) {
        setCachedValue<PlaceCardData>('place_card', key, json.data);
        return json.data;
      }
      return fallback;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return fallback;
  }
}

export async function geocodeCity(cityQuery: string): Promise<GeoCoordinates | null> {
  const clean = cityQuery.trim();
  if (clean.length < 2) return null;
  const key = clean.toLowerCase();
  const cached = getCachedValue<{ coords: GeoCoordinates | null }>('geocode', key, CLIENT_CACHE_TTL_MS);
  if (cached) {
    return cached.coords;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8_000);
    try {
      const resp = await fetch(`/api/geocode?q=${encodeURIComponent(clean)}`, {
        signal: controller.signal,
      });
      if (!resp.ok) return null;
      const json = (await resp.json()) as { found?: boolean; coords?: GeoCoordinates };
      const coords = json?.found && json.coords ? json.coords : null;
      setCachedValue<{ coords: GeoCoordinates | null }>('geocode', key, { coords });
      return coords;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}
