import { supabase } from '../lib/supabase';
import {
  AuthUser,
  ChatMessage,
  Conversation,
  CurrencyCode,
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
  },
): Promise<Trip> {
  const data = await apiRequest<{ item: Trip }>('/api/trips', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.item;
}

export async function deleteTrip(tripId: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    `/api/trips/${encodeURIComponent(tripId)}`,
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
