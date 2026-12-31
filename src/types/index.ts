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
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ModuleStageStatus = 'ready' | 'foundation';

export interface AppModuleMeta {
  id: string;
  label: string;
  path: string;
  description: string;
  stageStatus: ModuleStageStatus;
}
