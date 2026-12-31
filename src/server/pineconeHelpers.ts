import type { CrowdLevel } from '../types/index.js';
import { normalizeCrowdLevel } from '../utils/hiddenGems.js';
import { isValidPlaceImageUrl, normalizeWikimediaImageUrl } from '../utils/placeImages.js';

export interface NormalizedPlace {
  mongoId: string;
  name: string;
  city: string;
  type: string;
  description: string;
  bestTime: string;
  bestTimeToVisit?: string;
  bestSeason?: string;
  budget: string;
  country?: string;
  location?: string;
  imageUrl?: string;
  popularActivities?: string[];
  isHiddenGem?: boolean;
  crowdLevel?: CrowdLevel;
  localTip?: string;
  distanceKm?: number;
  isIndoor?: boolean;
}

export interface PineconePlaceRecord {
  _id: string;
  chunk_text: string;
  name: string;
  city: string;
  type: string;
  [key: string]: string;
}

function readStringField(doc: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const val = doc[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return '';
}

export function extractMongoIdString(rawId: unknown): string {
  if (typeof rawId === 'string') return rawId.trim();
  if (
    rawId &&
    typeof rawId === 'object' &&
    'toString' in rawId &&
    typeof (rawId as { toString: () => string }).toString === 'function'
  ) {
    const str = (rawId as { toString: () => string }).toString();
    return str === '[object Object]' ? '' : str.trim();
  }
  return '';
}

export function normalizeMongoPlaceDocument(doc: Record<string, unknown>): NormalizedPlace | null {
  const mongoId = extractMongoIdString(doc._id) || readStringField(doc, 'id', 'slug');
  const name = readStringField(doc, 'name', 'title');
  if (!mongoId || !name) return null;

  const city = readStringField(doc, 'city', 'location', 'region') || name;
  const type = readStringField(doc, 'type', 'category', 'badge') || 'Destination';
  const description = readStringField(doc, 'description', 'notes', 'summary');
  const bestTime = readStringField(doc, 'bestTime', 'best_time', 'bestTimeToVisit');
  const bestTimeToVisit = readStringField(doc, 'bestTimeToVisit') || bestTime || undefined;
  const bestSeason = readStringField(doc, 'bestSeason') || bestTime || undefined;
  const budget = readStringField(doc, 'budget', 'estimatedBudget', 'cost');
  const country = readStringField(doc, 'country') || undefined;
  const location = readStringField(doc, 'location') || undefined;
  const rawImageUrl = readStringField(doc, 'imageUrl', 'image_url');
  const imageUrl = isValidPlaceImageUrl(rawImageUrl)
    ? normalizeWikimediaImageUrl(rawImageUrl)
    : undefined;
  const popularActivities = Array.isArray(doc.popularActivities)
    ? doc.popularActivities
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim())
    : undefined;
  const isHiddenGem = doc.isHiddenGem === true ? true : doc.isHiddenGem === false ? false : undefined;
  const crowdLevel = normalizeCrowdLevel(doc.crowdLevel);
  const localTip = readStringField(doc, 'localTip', 'tips') || undefined;
  const distanceKm =
    typeof doc.distanceKm === 'number' && Number.isFinite(doc.distanceKm)
      ? doc.distanceKm
      : undefined;
  const isIndoor = typeof doc.isIndoor === 'boolean' ? doc.isIndoor : undefined;

  return {
    mongoId,
    name,
    city,
    type,
    description,
    bestTime,
    ...(bestTimeToVisit ? { bestTimeToVisit } : {}),
    ...(bestSeason ? { bestSeason } : {}),
    budget,
    ...(country ? { country } : {}),
    ...(location ? { location } : {}),
    ...(imageUrl ? { imageUrl } : {}),
    ...(popularActivities && popularActivities.length > 0 ? { popularActivities } : {}),
    ...(isHiddenGem !== undefined ? { isHiddenGem } : {}),
    ...(crowdLevel ? { crowdLevel } : {}),
    ...(localTip ? { localTip } : {}),
    ...(distanceKm !== undefined ? { distanceKm } : {}),
    ...(isIndoor !== undefined ? { isIndoor } : {}),
  };
}

export function formatPlaceChunkText(place: {
  name: string;
  city?: string;
  type?: string;
  description?: string;
  bestTime?: string;
  budget?: string;
  isHiddenGem?: boolean;
  crowdLevel?: CrowdLevel;
  localTip?: string;
}): string {
  const parts: string[] = [];
  if (place.name?.trim()) parts.push(`Place: ${place.name.trim()}`);
  if (place.city?.trim()) parts.push(`City: ${place.city.trim()}`);
  if (place.type?.trim()) parts.push(`Type: ${place.type.trim()}`);
  if (place.isHiddenGem) parts.push('Hidden gem: yes');
  if (place.crowdLevel) parts.push(`Crowd level: ${place.crowdLevel}`);
  if (place.description?.trim()) parts.push(`Description: ${place.description.trim()}`);
  if (place.bestTime?.trim()) parts.push(`Best time to visit: ${place.bestTime.trim()}`);
  if (place.localTip?.trim()) parts.push(`Local tip: ${place.localTip.trim()}`);
  if (place.budget?.trim()) parts.push(`Budget: ${place.budget.trim()}`);
  return parts.join(' | ');
}

export function buildPineconeRecord(place: NormalizedPlace): PineconePlaceRecord {
  return {
    _id: place.mongoId,
    chunk_text: formatPlaceChunkText(place),
    name: place.name,
    city: place.city,
    type: place.type,
  };
}

export function extractSearchHitIds(response: unknown): string[] {
  if (!response || typeof response !== 'object') return [];

  let items: unknown[] | null = null;
  if ('matches' in response && Array.isArray((response as { matches?: unknown }).matches)) {
    items = (response as { matches: unknown[] }).matches;
  } else {
    const resultObj = (response as { result?: unknown }).result;
    if (resultObj && typeof resultObj === 'object' && Array.isArray((resultObj as { hits?: unknown }).hits)) {
      items = (resultObj as { hits: unknown[] }).hits;
    }
  }

  if (!items) return [];

  const seen = new Set<string>();
  const ids: string[] = [];
  for (const hit of items) {
    if (!hit || typeof hit !== 'object') continue;
    const rawId = (hit as { _id?: unknown; id?: unknown })._id ?? (hit as { id?: unknown }).id;
    if (typeof rawId === 'string' && rawId.trim().length > 0) {
      const clean = rawId.trim();
      if (!seen.has(clean)) {
        seen.add(clean);
        ids.push(clean);
      }
    }
  }
  return ids;
}

export function buildMongoFallbackSearchTokens(query: string): string[] {
  const stopWords = new Set([
    'a',
    'an',
    'the',
    'in',
    'on',
    'at',
    'to',
    'for',
    'of',
    'and',
    'or',
    'is',
    'are',
    'best',
    'time',
    'visit',
    'tell',
    'me',
    'about',
    'plan',
    'trip',
    'places',
    'place',
    'near',
    'with',
    'what',
    'where',
    'how',
  ]);

  const rawTokens = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/gi, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !stopWords.has(t));

  return Array.from(new Set(rawTokens)).slice(0, 6);
}

export function escapeRegexLiteral(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function formatPlacesRagContext(
  places: NormalizedPlace[],
  source: 'pinecone' | 'mongodb-fallback',
): string {
  if (!places || places.length === 0) return '';
  const lines = places.slice(0, 5).map((p, index) => {
    const details = [
      `${index + 1}. ${p.name}`,
      p.city ? `City/Location: ${p.city}` : '',
      p.type ? `Type: ${p.type}` : '',
      p.bestTime ? `Best time: ${p.bestTime}` : '',
      p.budget ? `Budget: ${p.budget}` : '',
      p.description ? `Details: ${p.description}` : '',
      p.popularActivities && p.popularActivities.length > 0
        ? `Activities: ${p.popularActivities.slice(0, 3).join(', ')}`
        : '',
    ].filter(Boolean);
    return details.join(' | ');
  });

  return [
    `Retrieved verified travel place context (${source}):`,
    ...lines,
    'Use relevant details from this place knowledge when helpful, and enrich naturally with clear travel guidance.',
  ].join('\n');
}

export function chunkArray<T>(items: T[], size: number): T[][] {
  const safeSize = Math.max(1, Math.floor(size));
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    chunks.push(items.slice(i, i + safeSize));
  }
  return chunks;
}
