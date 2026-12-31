import {
  NearbyPlacesResult,
  sanitizeNearbyPlacesData,
} from '../utils/nearbyPlaces';
import {
  CLIENT_CACHE_TTL_MS,
  getCachedValue,
  setCachedValue,
} from '../utils/clientCache';

export interface SearchNearbyPlacesResponse {
  found: boolean;
  data?: NearbyPlacesResult;
  error?: string;
  retryable?: boolean;
}

export async function fetchNearbyPlaces(
  query: string,
  options?: { language?: string; signal?: AbortSignal },
): Promise<SearchNearbyPlacesResponse> {
  const cleanQuery = query.trim();
  if (!cleanQuery) {
    return { found: false };
  }

  const lang = options?.language || 'en';
  const cacheKey = `${lang}::${cleanQuery.toLowerCase().replace(/\s+/g, ' ')}`;
  const cached = getCachedValue<NearbyPlacesResult>(
    'places',
    cacheKey,
    CLIENT_CACHE_TTL_MS,
  );
  if (cached) {
    return { found: true, data: cached };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30_000);
  const forwardAbort = () => controller.abort();

  if (options?.signal) {
    if (options.signal.aborted) {
      clearTimeout(timeoutId);
      return { found: false };
    }
    options.signal.addEventListener('abort', forwardAbort, { once: true });
  }

  try {
    const response = await fetch('/api/places', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: cleanQuery, language: lang }),
      signal: controller.signal,
    });

    if (!response.ok) {
      let errMsg = 'Unable to load nearby places right now.';
      try {
        const body = (await response.json()) as { error?: string };
        if (body?.error) errMsg = body.error;
      } catch {
        // ignore JSON parse failure
      }
      return { found: false, error: errMsg, retryable: true };
    }

    const json = (await response.json()) as {
      found?: boolean;
      data?: unknown;
      error?: string;
    };

    if (!json.found || !json.data) {
      return { found: false };
    }

    const sanitized = sanitizeNearbyPlacesData(json.data, cleanQuery);
    if (!sanitized) {
      return { found: false };
    }

    setCachedValue<NearbyPlacesResult>('places', cacheKey, sanitized);

    return { found: true, data: sanitized };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      if (options?.signal?.aborted) {
        return { found: false };
      }
      return {
        found: false,
        error: 'Search took too long. Please try again.',
        retryable: true,
      };
    }
    return {
      found: false,
      error: 'Could not reach the places service. Please try again.',
      retryable: true,
    };
  } finally {
    clearTimeout(timeoutId);
    if (options?.signal) {
      options.signal.removeEventListener('abort', forwardAbort);
    }
  }
}
