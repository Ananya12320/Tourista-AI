export interface GeoCoordinates {
  lat: number;
  lng: number;
  displayName?: string;
}

export interface PlaceCardData {
  placeName: string;
  displayName: string;
  lat: number | null;
  lng: number | null;
  imageUrl: string | null;
  unsplashUrl: string;
  summary: string | null;
  source: 'wikipedia' | 'nominatim' | 'fallback';
}

const SKIP_DETECTION_PATTERN =
  /^(hi|hii+|hello|hey|namaste|good\s+(morning|afternoon|evening|night)|thanks|thank\s+you|thx|ok|okay|sure|great|nice|cool|bye|goodbye|yes|no|who\s+are\s+you|what\s+can\s+you\s+do|help)\s*[!?.]*$/i;

export function shouldSkipPlaceDetection(message: string): boolean {
  const trimmed = message.trim();
  if (trimmed.length < 2) return true;
  return SKIP_DETECTION_PATTERN.test(trimmed);
}

/**
 * Calculates approximate car travel time in hours using km / 40.
 */
export function calculateDriveHours(distanceKm: number): number {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return 0;
  return Math.max(0.1, Math.round((distanceKm / 40) * 10) / 10);
}

export function formatDistanceSummary(distanceKm: number | null): string {
  if (distanceKm === null || !Number.isFinite(distanceKm) || distanceKm < 0) {
    return '___ km from your location • Approx ___ hr by car';
  }
  const roundedKm = Math.round(distanceKm * 10) / 10;
  const displayKm = roundedKm >= 10 ? Math.round(roundedKm).toLocaleString('en-IN') : String(roundedKm);
  const hours = calculateDriveHours(roundedKm);
  const displayHr = Number.isInteger(hours) ? String(hours) : hours.toFixed(1);
  return `${displayKm} km from your location • Approx ${displayHr} hr by car`;
}

export function buildDirectionsUrl(
  lat: number | null,
  lng: number | null,
  placeName: string,
): string {
  if (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng)
  ) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(placeName.trim())}`;
}

export function buildUnsplashFallbackUrl(placeName: string): string {
  const clean = encodeURIComponent(`${placeName.trim()},travel`);
  return `https://source.unsplash.com/1200x600/?${clean}`;
}

export function sanitizeDetectedPlaceName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^["'`]+|["'`]+$/g, '').trim();
  if (!cleaned || cleaned.length < 2 || cleaned.length > 80) return null;
  if (/^(null|none|n\/a|unknown|no place)$/i.test(cleaned)) return null;
  return cleaned;
}

export function parsePlaceDetectionJson(rawText: string): string | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;
  try {
    const parsed = JSON.parse(trimmed) as { placeName?: unknown };
    return sanitizeDetectedPlaceName(parsed?.placeName);
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        const parsed = JSON.parse(match[0]) as { placeName?: unknown };
        return sanitizeDetectedPlaceName(parsed?.placeName);
      } catch {
        return null;
      }
    }
    return null;
  }
}
