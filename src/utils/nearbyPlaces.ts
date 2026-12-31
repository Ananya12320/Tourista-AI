export interface LatLng {
  lat: number;
  lng: number;
}

export interface StartingCityOption {
  name: string;
  state: string;
  lat: number;
  lng: number;
}

export interface MainPlaceInfo {
  name: string;
  region: string;
  description: string;
  imageUrl: string;
  imageKeyword: string;
  category: string;
  bestTimeToVisit: string;
  lat: number | null;
  lng: number | null;
}

export interface NearbyAttraction {
  id: string;
  name: string;
  description: string;
  category: string;
  distanceFromMainKm: number | null;
  lat: number | null;
  lng: number | null;
  bestTimeToVisit: string;
  entryFeeInr: string;
  timings: string;
  tips: string;
  imageUrl: string;
  imageKeyword: string;
}

export interface RestaurantInfo {
  id: string;
  name: string;
  diet: 'Veg' | 'Non-Veg' | 'Veg & Non-Veg';
  famousFood: string;
  costForTwoInr: string;
  distanceFromMainKm: number | null;
  lat: number | null;
  lng: number | null;
  rating: number | null;
  address: string;
  imageUrl: string;
  imageKeyword: string;
}

export interface NeedItem {
  available: boolean;
  note: string;
}

export interface NeedsAvailability {
  hotels: NeedItem;
  petrolPump: NeedItem;
  hospital: NeedItem;
  atm: NeedItem;
  busOrRailway: NeedItem;
  parking: NeedItem;
  washroom: NeedItem;
  mobileNetwork: NeedItem;
}

export interface NearbyPlacesResult {
  found: true;
  query: string;
  mainPlace: MainPlaceInfo;
  nearbyPlaces: NearbyAttraction[];
  restaurants: RestaurantInfo[];
  needs: NeedsAvailability;
}

export type FallbackImageCategory =
  | 'waterfall'
  | 'temple'
  | 'beach'
  | 'heritage'
  | 'mountain'
  | 'food'
  | 'city';

export const DEFAULT_STARTING_CITIES: StartingCityOption[] = [
  { name: 'Belagavi', state: 'Karnataka', lat: 15.8497, lng: 74.4977 },
  { name: 'Bengaluru', state: 'Karnataka', lat: 12.9716, lng: 77.5946 },
  { name: 'Hubballi', state: 'Karnataka', lat: 15.3647, lng: 75.124 },
  { name: 'Mysuru', state: 'Karnataka', lat: 12.2958, lng: 76.6394 },
  { name: 'Mangaluru', state: 'Karnataka', lat: 12.9141, lng: 74.856 },
  { name: 'Goa (Panaji)', state: 'Goa', lat: 15.4909, lng: 73.8278 },
  { name: 'Pune', state: 'Maharashtra', lat: 18.5204, lng: 73.8567 },
  { name: 'Mumbai', state: 'Maharashtra', lat: 19.076, lng: 72.8777 },
  { name: 'Hyderabad', state: 'Telangana', lat: 17.385, lng: 78.4867 },
  { name: 'Chennai', state: 'Tamil Nadu', lat: 13.0827, lng: 80.2707 },
  { name: 'New Delhi', state: 'Delhi', lat: 28.6139, lng: 77.209 },
];

export function haversineDistanceKm(
  lat1: number | null | undefined,
  lng1: number | null | undefined,
  lat2: number | null | undefined,
  lng2: number | null | undefined,
): number | null {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number' ||
    !Number.isFinite(lat1) ||
    !Number.isFinite(lng1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lng2)
  ) {
    return null;
  }

  if (Math.abs(lat1) > 90 || Math.abs(lat2) > 90 || Math.abs(lng1) > 180 || Math.abs(lng2) > 180) {
    return null;
  }

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const roadEstimateKm = R * c;
  return Math.round(roadEstimateKm * 10) / 10;
}

const EXPLICIT_PLACE_PATTERNS = [
  /^(?:nearby\s+places\s+(?:in|near|around)|places\s+(?:in|near|around|to\s+visit\s+in)|explore|visit|discover|search\s+(?:place)?)\s+([a-zA-Z\s,.-]{2,48})$/i,
];

const CONVERSATIONAL_WORDS =
  /\b(budget|cost|price|itinerary|days?|day|trip|plan|review|optimize|travellers?|travelers?|hotel|flight|train|best time|pack|visa|currency|inr|usd|weather|vs|versus|between|and|for me|help|thank)\b/i;

/**
 * Detects explicit nearby-places directory requests (e.g., "nearby places near Gokak Falls").
 * Single place names ("Gokak Falls", "Taj Mahal", "Paris", etc.) go through the universal
 * chat flow so they always show the Place Card FIRST followed by the bulleted AI text below.
 */
export function extractPlaceSearchQuery(input: string): string | null {
  const trimmed = input.trim().replace(/[?!.]+$/g, '').trim();
  if (trimmed.length < 6 || trimmed.length > 80) return null;

  for (const pattern of EXPLICIT_PLACE_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match && match[1]) {
      const cleaned = match[1].trim();
      if (cleaned.length >= 2 && !CONVERSATIONAL_WORDS.test(cleaned)) {
        return cleaned;
      }
    }
  }

  return null;
}

export function getFallbackImageCategory(hint: string): FallbackImageCategory {
  const lower = (hint || '').toLowerCase();
  if (/(fall|waterfall|dam|river|backwater|lake|stream|ghat)/.test(lower)) return 'waterfall';
  if (/(temple|mandir|church|mosque|shrine|yellamma|saundatti|matha)/.test(lower)) return 'temple';
  if (/(beach|coast|sea|island|bay|goa|amalfi|shack)/.test(lower)) return 'beach';
  if (/(fort|palace|ruin|hampi|mysore|jaipur|heritage|monument|museum|cave|stepwell)/.test(lower)) return 'heritage';
  if (/(hill|mountain|peak|valley|coorg|manali|himalaya|trek|viewpoint|forest)/.test(lower)) return 'mountain';
  if (/(restaurant|cafe|hotel|dhaba|food|biryani|dosa|thali|dining|eatery|sweet|meals)/.test(lower)) return 'food';
  return 'city';
}

export function formatInrPrice(raw: unknown, fallback = 'Free'): string {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    if (raw <= 0) return 'Free';
    const usd = Math.max(1, Math.round(raw / 83.5));
    return `₹${Math.round(raw).toLocaleString('en-IN')} ($${usd})`;
  }
  const str = String(raw).trim();
  if (!str) return fallback;
  if (/^free$/i.test(str) || str === '0' || /^₹\s*0$/.test(str)) return 'Free';
  if (str.includes('₹')) return str;
  return `₹${str}`;
}

function safeNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const num = Number(value.replace(/[^0-9.-]/g, ''));
    if (Number.isFinite(num)) return num;
  }
  return null;
}

function safeString(value: unknown, fallback = ''): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || fallback;
  }
  return fallback;
}

function safeNeed(value: unknown, defaultAvailable = true): NeedItem {
  if (typeof value === 'boolean') return { available: value, note: '' };
  if (value && typeof value === 'object') {
    const obj = value as { available?: unknown; note?: unknown };
    return {
      available: typeof obj.available === 'boolean' ? obj.available : defaultAvailable,
      note: safeString(obj.note, ''),
    };
  }
  return { available: defaultAvailable, note: '' };
}

function sanitizeImageUrl(url: unknown): string {
  const s = safeString(url, '');
  if (!s) return '';
  if (s.toLowerCase().includes('unsplash.com')) return '';
  if (/^https:\/\//i.test(s) && !s.includes(' ')) return s;
  return '';
}

function sanitizeDiet(raw: unknown): 'Veg' | 'Non-Veg' | 'Veg & Non-Veg' {
  const s = safeString(raw, '').toLowerCase();
  if (s.includes('both') || (s.includes('veg') && s.includes('non'))) return 'Veg & Non-Veg';
  if (s.includes('non')) return 'Non-Veg';
  return 'Veg';
}

export function sanitizeNearbyPlacesData(
  raw: unknown,
  fallbackQuery: string,
): NearbyPlacesResult | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.found === false) return null;

  const mp = obj.mainPlace;
  if (!mp || typeof mp !== 'object') return null;
  const mainObj = mp as Record<string, unknown>;
  const name = safeString(mainObj.name, '');
  if (!name) return null;

  const mainPlace: MainPlaceInfo = {
    name,
    region: safeString(mainObj.region, ''),
    description: safeString(
      mainObj.description,
      `Explore top attractions, local food, and traveler essentials around ${name}.`,
    ),
    imageUrl: sanitizeImageUrl(mainObj.imageUrl),
    imageKeyword: safeString(mainObj.imageKeyword, name),
    category: safeString(mainObj.category, 'Destination'),
    bestTimeToVisit: safeString(mainObj.bestTimeToVisit, 'Oct – Mar'),
    lat: safeNumber(mainObj.lat),
    lng: safeNumber(mainObj.lng),
  };

  const rawPlaces = Array.isArray(obj.nearbyPlaces) ? obj.nearbyPlaces : [];
  const nearbyPlaces: NearbyAttraction[] = rawPlaces
    .slice(0, 10)
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null;
      const p = item as Record<string, unknown>;
      const pName = safeString(p.name, '');
      if (!pName) return null;
      return {
        id: safeString(p.id, `place_${idx + 1}`),
        name: pName,
        description: safeString(p.description, `Popular sightseeing spot near ${name}.`),
        category: safeString(p.category, 'Attraction'),
        distanceFromMainKm: safeNumber(p.distanceFromMainKm),
        lat: safeNumber(p.lat),
        lng: safeNumber(p.lng),
        bestTimeToVisit: safeString(p.bestTimeToVisit, 'Oct – Mar'),
        entryFeeInr: formatInrPrice(p.entryFeeInr, 'Free'),
        timings: safeString(p.timings, '6:00 AM – 6:30 PM'),
        tips: safeString(p.tips, 'Visit early morning for pleasant weather and fewer crowds.'),
        imageUrl: sanitizeImageUrl(p.imageUrl),
        imageKeyword: safeString(p.imageKeyword, `${pName} ${safeString(p.category, 'india')}`),
      };
    })
    .filter((x): x is NearbyAttraction => x !== null);

  if (nearbyPlaces.length === 0) return null;

  const rawRestaurants = Array.isArray(obj.restaurants) ? obj.restaurants : [];
  const restaurants: RestaurantInfo[] = rawRestaurants
    .slice(0, 8)
    .map((item, idx): RestaurantInfo | null => {
      if (!item || typeof item !== 'object') return null;
      const r = item as Record<string, unknown>;
      const rName = safeString(r.name, '');
      if (!rName) return null;
      const ratingNum = safeNumber(r.rating);
      return {
        id: safeString(r.id, `rest_${idx + 1}`),
        name: rName,
        diet: sanitizeDiet(r.diet),
        famousFood: safeString(r.famousFood, 'Local traditional meals'),
        costForTwoInr: formatInrPrice(r.costForTwoInr, '₹400 – ₹700 ($5 – $8)'),
        distanceFromMainKm: safeNumber(r.distanceFromMainKm),
        lat: safeNumber(r.lat),
        lng: safeNumber(r.lng),
        rating:
          ratingNum !== null && ratingNum >= 1 && ratingNum <= 5
            ? Math.round(ratingNum * 10) / 10
            : 4.1,
        address: safeString(r.address, `Near ${name} town center`),
        imageUrl: sanitizeImageUrl(r.imageUrl),
        imageKeyword: safeString(r.imageKeyword, 'indian restaurant food'),
      };
    })
    .filter((x): x is RestaurantInfo => x !== null);

  const rawNeeds = (obj.needs && typeof obj.needs === 'object'
    ? obj.needs
    : {}) as Record<string, unknown>;

  const needs: NeedsAvailability = {
    hotels: safeNeed(rawNeeds.hotels, true),
    petrolPump: safeNeed(rawNeeds.petrolPump, true),
    hospital: safeNeed(rawNeeds.hospital, true),
    atm: safeNeed(rawNeeds.atm, true),
    busOrRailway: safeNeed(rawNeeds.busOrRailway, true),
    parking: safeNeed(rawNeeds.parking, true),
    washroom: safeNeed(rawNeeds.washroom, true),
    mobileNetwork: safeNeed(rawNeeds.mobileNetwork, true),
  };

  return {
    found: true,
    query: fallbackQuery,
    mainPlace,
    nearbyPlaces,
    restaurants,
    needs,
  };
}

export function extractJsonFromText(text: string): unknown {
  const trimmed = text.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced && fenced[1]) {
      try {
        return JSON.parse(fenced[1].trim());
      } catch {
        // continue
      }
    }
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}
