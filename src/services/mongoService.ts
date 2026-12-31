import { supabase } from '../lib/supabase';
import {
  AdminCheckpointItem,
  AuthUser,
  ChatMessage,
  Conversation,
  CrowdLevel,
  CurrencyCode,
  DayWeather,
  ItineraryDay,
  PhotoHistoryEntry,
  PhotoIdentificationResult,
  SavedPlace,
  TravelStyle,
  Trip,
  TripStatus,
  UserPrivateInfo,
  UserProfile,
} from '../types';

export interface CurrentSessionResponse {
  authenticated: boolean;
  blocked?: boolean;
  error?: string;
  user: AuthUser | null;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const accessToken = data.session?.access_token;

  const response = await fetch(path, {
    credentials: 'include',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(options.headers || {}),
    },
  });

  const payload = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(
      payload?.error || `Request failed with status ${response.status}`,
    );
  }
  return payload;
}

export async function fetchCurrentSession(): Promise<CurrentSessionResponse> {
  return apiRequest<CurrentSessionResponse>('/api/auth/me', {
    method: 'GET',
  });
}

export async function updateUserProfilePreferences(
  _uid: string,
  input: {
    displayName: string;
    preferredCurrency: CurrencyCode;
    travelStyle: TravelStyle;
    homeAirport?: string;
  },
): Promise<void> {
  await apiRequest<{ ok: boolean }>('/api/users/preferences', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function listUserConversations(_uid: string): Promise<Conversation[]> {
  const data = await apiRequest<{ items: Conversation[] }>('/api/conversations');
  return data.items;
}

export async function createConversation(
  _uid: string,
  title: string,
  destination?: string,
): Promise<Conversation> {
  const data = await apiRequest<{ item: Conversation }>('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title, destination }),
  });
  return data.item;
}

export async function updateConversationTitle(
  conversationId: string,
  newTitle: string,
): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    `/api/conversations/${encodeURIComponent(conversationId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ title: newTitle }),
    },
  );
}

export async function listConversationMessages(
  _uid: string,
  conversationId: string,
): Promise<ChatMessage[]> {
  const data = await apiRequest<{ items: ChatMessage[] }>(
    `/api/conversations/${encodeURIComponent(conversationId)}/messages`,
  );
  return data.items;
}

export async function appendChatTurn(
  _uid: string,
  conversationId: string,
  role: 'user' | 'assistant',
  content: string,
  nextMessageCount: number,
): Promise<ChatMessage> {
  const data = await apiRequest<{ item: ChatMessage }>(
    `/api/conversations/${encodeURIComponent(conversationId)}/messages`,
    {
      method: 'POST',
      body: JSON.stringify({ role, content, nextMessageCount }),
    },
  );
  return data.item;
}

export async function deleteConversation(conversationId: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    `/api/conversations/${encodeURIComponent(conversationId)}`,
    { method: 'DELETE' },
  );
}

export async function listUserTrips(_uid: string): Promise<Trip[]> {
  const data = await apiRequest<{ items: Trip[] }>('/api/trips');
  return data.items;
}

export async function createTrip(
  _uid: string,
  input: {
    title: string;
    destination: string;
    startDate?: string;
    endDate?: string;
    estimatedBudget?: number;
    currency: CurrencyCode;
    status: TripStatus;
    itinerary?: ItineraryDay[];
  },
): Promise<Trip> {
  const data = await apiRequest<{ item: Trip }>('/api/trips', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.item;
}

export async function updateTrip(
  tripId: string,
  input: {
    itinerary?: ItineraryDay[];
    estimatedBudget?: number;
    status?: TripStatus;
  },
): Promise<Trip> {
  const data = await apiRequest<{ item: Trip }>(
    `/api/trips/${encodeURIComponent(tripId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
  );
  return data.item;
}

export async function deleteTrip(tripId: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    `/api/trips/${encodeURIComponent(tripId)}`,
    { method: 'DELETE' },
  );
}

export interface CatalogPlaceItem {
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

export async function fetchPlacesCatalog(params?: {
  filter?: 'all' | 'famous' | 'hidden' | 'low-crowd';
  city?: string;
  maxKm?: number;
}): Promise<CatalogPlaceItem[]> {
  const qs = new URLSearchParams();
  if (params?.filter && params.filter !== 'all') qs.set('filter', params.filter);
  if (params?.city) qs.set('city', params.city);
  if (typeof params?.maxKm === 'number') qs.set('maxKm', String(params.maxKm));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const data = await apiRequest<{ items: CatalogPlaceItem[] }>(`/api/places/catalog${suffix}`);
  return Array.isArray(data.items) ? data.items : [];
}

export async function fetchHiddenGems(params?: {
  city?: string;
  maxKm?: number;
  crowd?: CrowdLevel;
}): Promise<CatalogPlaceItem[]> {
  const qs = new URLSearchParams();
  if (params?.city) qs.set('city', params.city);
  if (typeof params?.maxKm === 'number') qs.set('maxKm', String(params.maxKm));
  if (params?.crowd) qs.set('crowd', params.crowd);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const data = await apiRequest<{ items: CatalogPlaceItem[] }>(`/api/places/hidden-gems${suffix}`);
  return Array.isArray(data.items) ? data.items : [];
}

export async function listSavedPlaces(): Promise<SavedPlace[]> {
  const data = await apiRequest<{ items: SavedPlace[] }>('/api/saved-places');
  return Array.isArray(data.items) ? data.items : [];
}

export async function savePlace(input: {
  name: string;
  location?: string;
  city?: string;
  category?: string;
  notes?: string;
  description?: string;
  bestTime?: string;
  bestTimeToVisit?: string;
  budget?: string;
  imageUrl?: string;
  isHiddenGem?: boolean;
  crowdLevel?: CrowdLevel;
  localTip?: string;
  distanceKm?: number;
}): Promise<SavedPlace> {
  const data = await apiRequest<{ item: SavedPlace }>('/api/saved-places', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.item;
}

export async function deleteSavedPlace(placeId: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    `/api/saved-places/${encodeURIComponent(placeId)}`,
    { method: 'DELETE' },
  );
}

export async function adminListAllUsers(): Promise<UserProfile[]> {
  const data = await apiRequest<{ items: UserProfile[] }>('/api/admin/users');
  return data.items;
}

export async function adminSetUserBlockStatus(
  userId: string,
  isBlocked: boolean,
): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    `/api/admin/users/${encodeURIComponent(userId)}/block`,
    {
      method: 'PATCH',
      body: JSON.stringify({ isBlocked }),
    },
  );
}

export async function adminDeleteUserData(userId: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    `/api/admin/users/${encodeURIComponent(userId)}`,
    { method: 'DELETE' },
  );
}

export interface PineconeStatusResponse {
  ok: boolean;
  status: 'connected' | 'unconfigured' | 'error';
  indexName: string | null;
  dimension?: number;
  metric?: string;
  totalRecordCount?: number;
  mongoPlacesCount: number;
  error?: string;
}

export interface PineconeSyncResponse {
  ok: boolean;
  syncedCount: number;
  updatedImagesCount?: number;
  indexName: string;
  message: string;
}

export async function adminGetPineconeStatus(): Promise<PineconeStatusResponse> {
  return apiRequest<PineconeStatusResponse>('/api/admin/pinecone/status');
}

export async function adminSyncPlacesToPinecone(): Promise<PineconeSyncResponse> {
  return apiRequest<PineconeSyncResponse>('/api/admin/pinecone/sync', {
    method: 'POST',
  });
}

export async function adminRunCheckpoints(): Promise<{
  ok: boolean;
  checkpoints: AdminCheckpointItem[];
}> {
  return apiRequest<{ ok: boolean; checkpoints: AdminCheckpointItem[] }>(
    '/api/admin/checkpoints',
  );
}

export async function identifyPlaceFromPhoto(payload: {
  imageBase64?: string;
  mimeType?: string;
  selectedPlace?: string;
  selectedCity?: string;
}): Promise<PhotoIdentificationResult> {
  const data = await apiRequest<{ ok: boolean; result: PhotoIdentificationResult }>(
    '/api/photo-to-place',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
  return data.result;
}

export async function listPhotoHistory(): Promise<PhotoHistoryEntry[]> {
  const data = await apiRequest<{ items: PhotoHistoryEntry[] }>('/api/photo-history');
  return Array.isArray(data.items) ? data.items : [];
}

export async function savePhotoHistoryItem(input: {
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
}): Promise<PhotoHistoryEntry> {
  const data = await apiRequest<{ item: PhotoHistoryEntry }>('/api/photo-history', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.item;
}

export interface TripWeatherResponse {
  ok: boolean;
  destination: string;
  source: 'open-meteo' | 'seasonal-estimate';
  sourceLabel: string;
  days: DayWeather[];
}

export async function fetchTripWeather(payload: {
  destination: string;
  startDate?: string;
  endDate?: string;
  days?: number;
}): Promise<TripWeatherResponse> {
  return apiRequest<TripWeatherResponse>('/api/weather', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface WeatherReplanResponse {
  ok: boolean;
  originalDay: ItineraryDay;
  replannedDay: ItineraryDay;
  summary: string;
  indoorSwaps: string[];
  source: 'mongodb+gemini' | 'gemini' | 'mongodb';
}

export async function replanTripDay(payload: {
  destination: string;
  day: ItineraryDay;
  weather: { rainChance: number; tempMaxC: number; condition: string };
  currency?: CurrencyCode;
}): Promise<WeatherReplanResponse> {
  return apiRequest<WeatherReplanResponse>('/api/weather/replan', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
