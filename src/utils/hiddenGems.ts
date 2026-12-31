import type { CrowdLevel } from '../types/index.js';

export type ExploreFilterMode = 'all' | 'famous' | 'hidden' | 'low-crowd';

export interface CrowdBadgeStyle {
  label: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  dotClass: string;
}

export function normalizeCrowdLevel(raw: unknown): CrowdLevel | undefined {
  if (typeof raw !== 'string') return undefined;
  const lower = raw.trim().toLowerCase();
  if (lower === 'low' || lower === 'quiet' || lower === 'peaceful') return 'Low';
  if (lower === 'medium' || lower === 'moderate') return 'Medium';
  if (lower === 'high' || lower === 'busy' || lower === 'crowded') return 'High';
  return undefined;
}

export function getCrowdBadgeStyle(level?: CrowdLevel): CrowdBadgeStyle {
  switch (level) {
    case 'Low':
      return {
        label: 'Low Crowd',
        bgClass: 'bg-emerald-500/15 dark:bg-emerald-500/20',
        textClass: 'text-emerald-700 dark:text-emerald-300',
        borderClass: 'border-emerald-500/35',
        dotClass: 'bg-emerald-500',
      };
    case 'Medium':
      return {
        label: 'Medium Crowd',
        bgClass: 'bg-amber-500/15 dark:bg-amber-500/20',
        textClass: 'text-amber-700 dark:text-amber-300',
        borderClass: 'border-amber-500/35',
        dotClass: 'bg-amber-500',
      };
    case 'High':
      return {
        label: 'High Crowd',
        bgClass: 'bg-rose-500/15 dark:bg-rose-500/20',
        textClass: 'text-rose-700 dark:text-rose-300',
        borderClass: 'border-rose-500/35',
        dotClass: 'bg-rose-500',
      };
    default:
      return {
        label: 'Medium Crowd',
        bgClass: 'bg-amber-500/15 dark:bg-amber-500/20',
        textClass: 'text-amber-700 dark:text-amber-300',
        borderClass: 'border-amber-500/35',
        dotClass: 'bg-amber-500',
      };
  }
}

export function matchesExploreFilter(
  place: { isHiddenGem?: boolean; crowdLevel?: CrowdLevel },
  mode: ExploreFilterMode,
): boolean {
  if (mode === 'all') return true;
  if (mode === 'famous') return !place.isHiddenGem;
  if (mode === 'hidden') return Boolean(place.isHiddenGem);
  if (mode === 'low-crowd') return place.crowdLevel === 'Low';
  return true;
}

const HIDDEN_GEM_KEYWORDS = [
  'hidden gem',
  'hidden gems',
  'hidden place',
  'hidden places',
  'hidden spot',
  'hidden spots',
  'less crowded',
  'least crowded',
  'low crowd',
  'not crowded',
  'uncrowded',
  'offbeat',
  'secret place',
  'secret places',
  'lesser known',
  'lesser-known',
  'peaceful place',
  'quiet place',
  'quiet spots',
  'avoid crowd',
  'fewer tourists',
];

export function isHiddenGemsQuery(message: string): boolean {
  if (!message || typeof message !== 'string') return false;
  const lower = message.toLowerCase();
  return HIDDEN_GEM_KEYWORDS.some((kw) => lower.includes(kw));
}

const KNOWN_CITY_ALIASES: Record<string, string> = {
  mysuru: 'mysore',
  mysore: 'mysore',
  bangalore: 'bengaluru',
  bengaluru: 'bengaluru',
  goa: 'goa',
  panaji: 'goa',
  panjim: 'goa',
  coorg: 'coorg',
  kodagu: 'coorg',
  madikeri: 'coorg',
  jaipur: 'jaipur',
  manali: 'manali',
  kyoto: 'kyoto',
  amalfi: 'amalfi',
};

export function extractCityKey(text?: string): string | null {
  if (!text || typeof text !== 'string') return null;
  const lower = text.toLowerCase();
  const sortedKeys = Object.keys(KNOWN_CITY_ALIASES).sort((a, b) => b.length - a.length);
  for (const alias of sortedKeys) {
    if (lower.includes(alias)) {
      return KNOWN_CITY_ALIASES[alias];
    }
  }
  return null;
}

export function findHiddenGemsNear<
  T extends {
    name: string;
    city?: string;
    location?: string;
    isHiddenGem?: boolean;
    distanceKm?: number;
    crowdLevel?: CrowdLevel;
  },
>(places: T[], cityOrPlaceName: string, maxDistanceKm = 10): T[] {
  const targetKey = extractCityKey(cityOrPlaceName);
  const normTarget = cityOrPlaceName.trim().toLowerCase();

  return places
    .filter((p) => {
      if (!p.isHiddenGem) return false;
      if (typeof p.distanceKm === 'number' && p.distanceKm > maxDistanceKm) return false;
      if (normTarget && p.name.trim().toLowerCase() === normTarget) return false;

      if (targetKey) {
        const placeCityKey = extractCityKey(`${p.city || ''} ${p.location || ''}`);
        return placeCityKey === targetKey;
      }

      if (!normTarget) return true;
      const hay = `${p.city || ''} ${p.location || ''}`.toLowerCase();
      return hay.includes(normTarget);
    })
    .sort((a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99));
}

export function formatHiddenGemsRagContext(
  gems: {
    name: string;
    city: string;
    distanceKm?: number;
    crowdLevel?: CrowdLevel;
    bestTime?: string;
    bestSeason?: string;
    localTip?: string;
    description?: string;
  }[],
): string {
  if (!gems.length) return '';
  const lines = gems.slice(0, 6).map((g, idx) => {
    const parts = [
      `${idx + 1}. ${g.name} (${g.city})`,
      typeof g.distanceKm === 'number' ? `Distance: ${g.distanceKm} km` : '',
      g.crowdLevel ? `Crowd Level: ${g.crowdLevel}` : '',
      g.bestTime ? `Best time: ${g.bestTime}` : '',
      g.bestSeason ? `Best season: ${g.bestSeason}` : '',
      g.localTip ? `Local tip: ${g.localTip}` : '',
      g.description ? `Details: ${g.description}` : '',
      '[Source: Tourista Database]',
    ].filter(Boolean);
    return parts.join(' | ');
  });

  return [
    'Verified Hidden Gems & Low-Crowd Places from Tourista Database:',
    ...lines,
    'Always cite these places clearly with "Source: Tourista Database", include their crowd level, approximate distance, and local tip.',
  ].join('\n');
}
