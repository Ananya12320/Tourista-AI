import {
  buildPlaceImageSearchQuery,
  isValidPlaceImageUrl,
  lookupKnownPlaceImageUrl,
  normalizeWikimediaImageUrl,
} from '../utils/placeImages.js';

const USER_AGENT = 'TouristaAI/1.0 (https://tourista.ai; travel-companion)';
const IMAGE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE_SIZE = 400;

interface CachedImageEntry {
  imageUrl: string | null;
  summary: string | null;
  title?: string;
  lat?: number | null;
  lng?: number | null;
  timestamp: number;
}

const imageResolveCache = new Map<string, CachedImageEntry>();

const GENERIC_PLACE_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'near',
  'from',
  'into',
  'hotel',
  'restaurant',
  'cafe',
  'mess',
  'bhavan',
  'darshini',
  'palace',
  'temple',
  'fort',
  'lake',
  'park',
  'garden',
  'gardens',
  'hill',
  'hills',
  'falls',
  'waterfall',
  'beach',
  'church',
  'cathedral',
  'museum',
  'zoo',
  'sanctuary',
  'road',
  'street',
  'market',
  'india',
  'karnataka',
]);

function tokenizeForMatch(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3);
}

/**
 * Ensures an article or Wikimedia file title actually refers to the requested
 * place name rather than just matching the city name (so a restaurant in Mysore
 * never picks up the generic "Mysore" Wikipedia page photo of Mysore Palace).
 */
export function isRelevantImageResultTitle(
  candidateTitle: string,
  placeName: string,
  city?: string,
): boolean {
  const candidateNorm = candidateTitle
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ');
  const placeTokens = tokenizeForMatch(placeName);
  if (placeTokens.length === 0) return false;

  const cityTokens = new Set(tokenizeForMatch(city || ''));
  const nonCityTokens = placeTokens.filter((t) => !cityTokens.has(t));
  const checkTokens = nonCityTokens.length > 0 ? nonCityTokens : placeTokens;

  const specificTokens = checkTokens.filter((t) => !GENERIC_PLACE_WORDS.has(t));
  const targetTokens = specificTokens.length > 0 ? specificTokens : checkTokens;

  const matchCount = targetTokens.filter((tok) => candidateNorm.includes(tok)).length;
  if (targetTokens.length === 1) {
    return matchCount === 1;
  }
  return matchCount >= Math.min(2, Math.ceil(targetTokens.length / 2));
}

function setCachedImage(key: string, entry: CachedImageEntry): void {
  if (imageResolveCache.size >= MAX_CACHE_SIZE) {
    const oldest = imageResolveCache.keys().next().value;
    if (oldest) imageResolveCache.delete(oldest);
  }
  imageResolveCache.set(key, entry);
}

async function fetchWikipediaRestSummary(title: string): Promise<{
  imageUrl: string | null;
  summary: string | null;
  title?: string;
  lat?: number | null;
  lng?: number | null;
} | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      title.trim().replace(/\s+/g, '_'),
    )}`;
    const resp = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!resp.ok) return null;

    const data = (await resp.json()) as {
      type?: string;
      title?: string;
      extract?: string;
      thumbnail?: { source?: string };
      originalimage?: { source?: string };
      coordinates?: { lat?: number; lon?: number };
    };

    if (data.type === 'disambiguation') return null;

    const rawUrl = data.thumbnail?.source || data.originalimage?.source || null;
    const cleanUrl =
      rawUrl && isValidPlaceImageUrl(rawUrl) ? normalizeWikimediaImageUrl(rawUrl) : null;

    const lat =
      typeof data.coordinates?.lat === 'number' && Number.isFinite(data.coordinates.lat)
        ? data.coordinates.lat
        : null;
    const lng =
      typeof data.coordinates?.lon === 'number' && Number.isFinite(data.coordinates.lon)
        ? data.coordinates.lon
        : null;

    return {
      imageUrl: cleanUrl,
      summary: typeof data.extract === 'string' ? data.extract.slice(0, 260) : null,
      title: data.title,
      lat,
      lng,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function searchWikipediaOpensearch(query: string): Promise<string[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const url = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(
      query,
    )}&limit=5&namespace=0&format=json`;
    const resp = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: controller.signal,
    });
    if (!resp.ok) return [];
    const data = (await resp.json()) as [string, string[]];
    return Array.isArray(data?.[1]) ? data[1] : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function searchWikimediaCommonsImage(
  searchQuery: string,
  placeName: string,
  city?: string,
): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const url =
      `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6` +
      `&gsrsearch=${encodeURIComponent(searchQuery)}` +
      `&gsrlimit=6&prop=imageinfo&iiprop=url|mime&iiurlwidth=960&format=json`;
    const resp = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: controller.signal,
    });
    if (!resp.ok) return null;

    const json = (await resp.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            index?: number;
            title?: string;
            imageinfo?: Array<{
              thumburl?: string;
              url?: string;
              mime?: string;
            }>;
          }
        >;
      };
    };

    const pages = Object.values(json?.query?.pages || {}).sort(
      (a, b) => (a.index ?? 99) - (b.index ?? 99),
    );

    for (const page of pages) {
      const title = page.title || '';
      const lowerTitle = title.toLowerCase();
      if (
        lowerTitle.includes('map') ||
        lowerTitle.includes('coat of arms') ||
        lowerTitle.includes('emblem') ||
        lowerTitle.includes('logo') ||
        lowerTitle.endsWith('.svg') ||
        lowerTitle.endsWith('.pdf')
      ) {
        continue;
      }

      if (!isRelevantImageResultTitle(title, placeName, city)) {
        continue;
      }

      const info = page.imageinfo?.[0];
      const mime = (info?.mime || '').toLowerCase();
      if (!mime.startsWith('image/jpeg') && !mime.startsWith('image/png') && !mime.startsWith('image/webp')) {
        continue;
      }

      const rawUrl = info?.thumburl || info?.url || '';
      if (isValidPlaceImageUrl(rawUrl)) {
        return normalizeWikimediaImageUrl(rawUrl);
      }
    }

    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function resolvePlaceWikipediaSummary(
  placeName: string,
  city?: string,
): Promise<{
  imageUrl: string | null;
  summary: string | null;
  title?: string;
  lat?: number | null;
  lng?: number | null;
}> {
  const cleanPlace = placeName.trim();
  const cleanCity = (city || '').trim();
  if (!cleanPlace) return { imageUrl: null, summary: null };

  const searchQuery = buildPlaceImageSearchQuery(cleanPlace, cleanCity);
  const cacheKey = searchQuery.toLowerCase();
  const cached = imageResolveCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < IMAGE_CACHE_TTL_MS) {
    return {
      imageUrl: cached.imageUrl,
      summary: cached.summary,
      title: cached.title,
      lat: cached.lat,
      lng: cached.lng,
    };
  }

  const knownUrl = lookupKnownPlaceImageUrl(cleanPlace, cleanCity);

  // Try exact title summary first for metadata/coordinates/summary
  const directSummary = await fetchWikipediaRestSummary(cleanPlace);
  if (directSummary?.imageUrl && isRelevantImageResultTitle(directSummary.title || cleanPlace, cleanPlace, cleanCity)) {
    const finalUrl = knownUrl || directSummary.imageUrl;
    const entry: CachedImageEntry = {
      ...directSummary,
      imageUrl: finalUrl,
      timestamp: Date.now(),
    };
    setCachedImage(cacheKey, entry);
    return entry;
  }

  // Fallback 1: Wikipedia Opensearch using the exact "<place name> <city>" query
  const titles = await searchWikipediaOpensearch(searchQuery);
  for (const candidate of titles) {
    if (!isRelevantImageResultTitle(candidate, cleanPlace, cleanCity)) continue;
    const resolved = await fetchWikipediaRestSummary(candidate);
    if (resolved?.imageUrl) {
      const finalUrl = knownUrl || resolved.imageUrl;
      const entry: CachedImageEntry = {
        ...resolved,
        imageUrl: finalUrl,
        timestamp: Date.now(),
      };
      setCachedImage(cacheKey, entry);
      return entry;
    }
  }

  if (knownUrl) {
    const entry: CachedImageEntry = {
      imageUrl: knownUrl,
      summary: directSummary?.summary ?? null,
      title: directSummary?.title ?? cleanPlace,
      lat: directSummary?.lat ?? null,
      lng: directSummary?.lng ?? null,
      timestamp: Date.now(),
    };
    setCachedImage(cacheKey, entry);
    return entry;
  }

  // Fallback 2: Wikimedia Commons file search using exact "<place name> <city>" query
  const commonsUrl = await searchWikimediaCommonsImage(searchQuery, cleanPlace, cleanCity);
  const entry: CachedImageEntry = {
    imageUrl: commonsUrl,
    summary: directSummary?.summary ?? null,
    title: directSummary?.title ?? cleanPlace,
    lat: directSummary?.lat ?? null,
    lng: directSummary?.lng ?? null,
    timestamp: Date.now(),
  };
  setCachedImage(cacheKey, entry);
  return entry;
}

/**
 * Resolves a location-accurate image URL for any place:
 * 1. Curated verified landmark/destination Wikimedia URL
 * 2. Valid non-Unsplash existing URL if provided
 * 3. Live Wikipedia / Wikimedia Commons search using exact "<place name> <city>" query
 * Returns `null` when no verified photo exists so callers render a named placeholder.
 */
export async function resolvePlaceImageUrl(
  placeName: string,
  city?: string,
  existingUrl?: string | null,
): Promise<string | null> {
  const cleanPlace = placeName.trim();
  const cleanCity = (city || '').trim();
  if (!cleanPlace) return null;

  const known = lookupKnownPlaceImageUrl(cleanPlace, cleanCity);
  if (known) return known;

  if (isValidPlaceImageUrl(existingUrl)) {
    return normalizeWikimediaImageUrl(existingUrl);
  }

  const resolved = await resolvePlaceWikipediaSummary(cleanPlace, cleanCity);
  return resolved.imageUrl;
}
