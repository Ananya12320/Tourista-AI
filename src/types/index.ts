export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'JPY' | 'AUD' | 'CAD';

export type TravelStyle = 'balanced' | 'budget' | 'luxury' | 'adventure' | 'cultural';

export type TripStatus = 'planning' | 'confirmed' | 'completed';

export type ConversationStatus = 'active' | 'archived';

export type MessageRole = 'user' | 'assistant';

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  role?: 'admin' | 'user';
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email?: string;
  role?: 'admin' | 'user';
  isBlocked?: boolean;
  preferredCurrency: CurrencyCode;
  travelStyle: TravelStyle;
  homeAirport?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  photoUrl?: string;
  updatedAt?: unknown;
}

export interface Conversation {
  id: string;
  ownerId: string;
  title: string;
  destination?: string;
  lastMessagePreview?: string;
  messageCount: number;
  status: ConversationStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  ownerId: string;
  role: MessageRole;
  content: string;
  createdAt?: unknown;
}

export type CrowdLevel = 'Low' | 'Medium' | 'High';

export interface ItineraryActivity {
  timeSlot: string;
  title: string;
  category: string;
  isOutdoor: boolean;
  estimatedCost: number;
  notes?: string;
  source?: 'Tourista Database' | 'AI suggestion';
}

export interface DayWeather {
  date: string;
  dayNumber: number;
  tempMaxC: number;
  tempMinC: number;
  rainChance: number;
  condition: string;
  weatherKind: 'sunny' | 'partly-cloudy' | 'cloudy' | 'rain' | 'storm' | 'hot';
  source: 'open-meteo' | 'seasonal-estimate';
  sourceLabel: string;
  alert: {
    type: 'rain' | 'extreme-heat';
    message: string;
  } | null;
}

export interface ItineraryDay {
  dayNumber: number;
  date?: string;
  theme: string;
  activities: ItineraryActivity[];
  estimatedDayCost: number;
  weatherReplanned?: boolean;
  replanNote?: string;
}

export interface Trip {
  id: string;
  ownerId: string;
  title: string;
  destination: string;
  startDate?: string;
  endDate?: string;
  estimatedBudget?: number;
  currency: CurrencyCode;
  status: TripStatus;
  itinerary?: ItineraryDay[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavedPlace {
  id: string;
  ownerId: string;
  name: string;
  location: string;
  city?: string;
  category: string;
  notes?: string;
  imageUrl?: string;
  isHiddenGem?: boolean;
  crowdLevel?: CrowdLevel;
  bestTimeToVisit?: string;
  localTip?: string;
  distanceKm?: number;
  createdAt?: unknown;
}

export interface PhotoMatchCandidate {
  placeName: string;
  city: string;
  reason: string;
  confidence: number;
}

export interface PhotoIdentificationResult {
  id?: string;
  placeName: string;
  city: string;
  state: string;
  confidence: number;
  category: string;
  shortHistory: string;
  bestTimeToVisit: string;
  entryFee: string;
  timings: string;
  tips: string;
  sourceLabel: 'Source: Tourista Database' | 'AI identified';
  matchedFromDb: boolean;
  imageUrl?: string;
  needsClearerPhoto: boolean;
  possibleMatches: PhotoMatchCandidate[];
  nearbyPlaces: { name: string; category?: string; distanceKm?: number | null; crowdLevel?: CrowdLevel; imageUrl?: string }[];
  nearbyFood: { name: string; famousFood?: string; costForTwoInr?: string; diet?: string }[];
  nearbyHotels: { name: string; note?: string }[];
  hiddenGems: { name: string; distanceKm?: number; crowdLevel?: CrowdLevel; localTip?: string; bestTimeToVisit?: string; imageUrl?: string }[];
}

export interface PhotoHistoryEntry {
  id: string;
  ownerId: string;
  placeName: string;
  city: string;
  state?: string;
  confidence: number;
  category: string;
  sourceLabel: 'Source: Tourista Database' | 'AI identified';
  imageUrl?: string;
  shortHistory?: string;
  bestTimeToVisit?: string;
  entryFee?: string;
  timings?: string;
  tips?: string;
  createdAt?: string;
}

export interface AdminCheckpointItem {
  id: 'photo-to-place' | 'hidden-gems' | 'weather-replanning';
  title: string;
  status: 'pass' | 'warn' | 'fail';
  summary: string;
  details: string[];
  checkedAt: string;
}

export interface FeedbackItem {
  id: string;
  userId?: string;
  userName: string;
  rating: number;
  category: string;
  message: string;
  createdAt: string;
}

export interface SupportTicketItem {
  id: string;
  userId?: string;
  userName: string;
  email: string;
  subject: string;
  message: string;
  screenshotUrl?: string;
  status: 'Open' | 'Resolved';
  createdAt: string;
}

export type ModuleStageStatus = 'ready' | 'foundation';

export interface AppModuleMeta {
  id: string;
  label: string;
  path: string;
  description: string;
  stageStatus: ModuleStageStatus;
}
