import { SUPPORTED_CURRENCIES, TOKENS, TRAVEL_STYLES } from '../config/tokens.js';
import { CurrencyCode, MessageRole, TravelStyle, TripStatus } from '../types/index.js';

export function clampString(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

export function sanitizeCurrency(code: unknown): CurrencyCode {
  if (typeof code === 'string' && (SUPPORTED_CURRENCIES as readonly string[]).includes(code)) {
    return code as CurrencyCode;
  }
  return 'INR';
}

export function sanitizeTravelStyle(style: unknown): TravelStyle {
  if (typeof style === 'string' && TRAVEL_STYLES.some((item) => item.value === style)) {
    return style as TravelStyle;
  }
  return 'balanced';
}

export function sanitizeTripStatus(status: unknown): TripStatus {
  if (status === 'planning' || status === 'confirmed' || status === 'completed') {
    return status;
  }
  return 'planning';
}

export function sanitizeMessageRole(role: unknown): MessageRole | null {
  if (role === 'user' || role === 'assistant') {
    return role;
  }
  return null;
}

export function isValidResourceId(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return trimmed.length >= 1 && trimmed.length <= 128 && /^[A-Za-z0-9_-]+$/.test(trimmed);
}

export function extractDatabaseName(uri: string, fallback = 'tourista_ai'): string {
  try {
    const trimmed = uri.trim();
    const afterScheme = trimmed.replace(/^mongodb(\+srv)?:\/\//i, '');
    const slashIndex = afterScheme.indexOf('/');
    if (slashIndex === -1) return fallback;
    const afterSlash = afterScheme.slice(slashIndex + 1);
    const dbPart = afterSlash.split('?')[0]?.trim();
    if (!dbPart) return fallback;
    return /^[A-Za-z0-9_-]{1,64}$/.test(dbPart) ? dbPart : fallback;
  } catch {
    return fallback;
  }
}

export function normalizeMongoUri(rawUri: string): {
  uri: string;
  hasPlaceholder: boolean;
} {
  let cleaned = rawUri.trim();
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  const schemeMatch = /^(mongodb(?:\+srv)?:\/\/)(.*)$/i.exec(cleaned);
  if (!schemeMatch) {
    return { uri: cleaned, hasPlaceholder: false };
  }

  const [, scheme, rest] = schemeMatch;
  const slashIdx = rest.indexOf('/');
  const authority = slashIdx === -1 ? rest : rest.slice(0, slashIdx);
  const suffix = slashIdx === -1 ? '' : rest.slice(slashIdx);
  const lastAt = authority.lastIndexOf('@');
  if (lastAt === -1) {
    return { uri: cleaned, hasPlaceholder: false };
  }

  const userInfo = authority.slice(0, lastAt);
  const host = authority.slice(lastAt + 1);
  const colonIdx = userInfo.indexOf(':');
  if (colonIdx === -1) {
    return { uri: cleaned, hasPlaceholder: false };
  }

  const username = userInfo.slice(0, colonIdx);
  const password = userInfo.slice(colonIdx + 1);
  const hasPlaceholder =
    /^<.*>$/.test(password.trim()) || /^<.*>$/.test(username.trim());

  if (hasPlaceholder) {
    return { uri: cleaned, hasPlaceholder: true };
  }

  // Only re-encode password if it contains raw reserved characters that break URI auth
  const needsEncoding = /[:/?#\[\]@ ]/.test(password);
  if (!needsEncoding) {
    return { uri: `${scheme}${username}:${password}@${host}${suffix}`, hasPlaceholder: false };
  }

  let decodedPass = password;
  try {
    decodedPass = decodeURIComponent(password);
  } catch {
    decodedPass = password;
  }
  const encodedPass = encodeURIComponent(decodedPass);
  return {
    uri: `${scheme}${username}:${encodedPass}@${host}${suffix}`,
    hasPlaceholder: false,
  };
}

export function sanitizeMongoError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? 'Database error');
  return raw.replace(/mongodb(\+srv)?:\/\/[^\s]+/gi, 'mongodb://[redacted]');
}

export function parseBearerToken(authHeader: unknown): string | null {
  if (typeof authHeader !== 'string') return null;
  const match = /^Bearer\s+([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)$/i.exec(
    authHeader.trim(),
  );
  return match ? match[1] : null;
}

export function sanitizeUserPreferencesInput(body: unknown): {
  valid: boolean;
  error?: string;
  data?: {
    displayName: string;
    preferredCurrency: CurrencyCode;
    travelStyle: TravelStyle;
    homeAirport: string;
  };
} {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, error: 'Invalid preferences payload.' };
  }
  const obj = body as Record<string, unknown>;
  const displayName = clampString(obj.displayName, TOKENS.limits.displayNameMax);
  if (!displayName) {
    return { valid: false, error: 'Display name is required.' };
  }
  return {
    valid: true,
    data: {
      displayName,
      preferredCurrency: sanitizeCurrency(obj.preferredCurrency),
      travelStyle: sanitizeTravelStyle(obj.travelStyle),
      homeAirport: clampString(obj.homeAirport, TOKENS.limits.homeAirportMax),
    },
  };
}

export function sanitizeTripInput(body: unknown): {
  valid: boolean;
  error?: string;
  data?: {
    title: string;
    destination: string;
    startDate?: string;
    endDate?: string;
    estimatedBudget?: number;
    currency: CurrencyCode;
    status: TripStatus;
  };
} {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, error: 'Invalid trip payload.' };
  }
  const obj = body as Record<string, unknown>;
  const destination = clampString(obj.destination, TOKENS.limits.destinationMax);
  if (!destination) {
    return { valid: false, error: 'Destination is required.' };
  }
  const title = clampString(obj.title, TOKENS.limits.tripTitleMax) || `Trip to ${destination}`;
  const startDate = clampString(obj.startDate, 32) || undefined;
  const endDate = clampString(obj.endDate, 32) || undefined;

  let estimatedBudget: number | undefined;
  if (typeof obj.estimatedBudget === 'number' && Number.isFinite(obj.estimatedBudget)) {
    estimatedBudget = Math.max(0, Math.min(10_000_000, obj.estimatedBudget));
  }

  return {
    valid: true,
    data: {
      title,
      destination,
      startDate,
      endDate,
      estimatedBudget,
      currency: sanitizeCurrency(obj.currency),
      status: sanitizeTripStatus(obj.status),
    },
  };
}

export function parseCookieHeader(cookieHeader: unknown, cookieName: string): string | null {
  if (typeof cookieHeader !== 'string' || !cookieHeader.trim()) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx === -1) continue;
    const key = pair.slice(0, eqIdx).trim();
    if (key === cookieName) {
      const rawVal = pair.slice(eqIdx + 1).trim();
      if (!rawVal) return null;
      try {
        return decodeURIComponent(rawVal);
      } catch {
        return rawVal;
      }
    }
  }
  return null;
}

const EMAIL_FORMAT_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function sanitizeSignupInput(body: unknown): {
  valid: boolean;
  error?: string;
  data?: {
    name: string;
    email: string;
    password: string;
  };
} {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, error: 'Please fill in your name, email, and password.' };
  }
  const obj = body as Record<string, unknown>;
  const name = clampString(obj.name, TOKENS.limits.displayNameMax);
  if (!name) {
    return { valid: false, error: 'Please enter your full name.' };
  }
  const rawEmail = clampString(obj.email, 254).toLowerCase();
  if (!rawEmail || !EMAIL_FORMAT_REGEX.test(rawEmail)) {
    return { valid: false, error: 'Please enter a valid email address.' };
  }
  if (typeof obj.password !== 'string' || obj.password.length === 0) {
    return { valid: false, error: 'Please enter a password.' };
  }
  if (obj.password.length < 6) {
    return { valid: false, error: 'Password must be at least 6 characters.' };
  }
  if (obj.password.length > 128) {
    return { valid: false, error: 'Password must be 128 characters or fewer.' };
  }
  return {
    valid: true,
    data: {
      name,
      email: rawEmail,
      password: obj.password,
    },
  };
}

export function sanitizeLoginInput(body: unknown): {
  valid: boolean;
  error?: string;
  data?: {
    email: string;
    password: string;
  };
} {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, error: 'Please enter your email and password.' };
  }
  const obj = body as Record<string, unknown>;
  const rawEmail = clampString(obj.email, 254).toLowerCase();
  if (!rawEmail || !EMAIL_FORMAT_REGEX.test(rawEmail)) {
    return { valid: false, error: 'Please enter a valid email address.' };
  }
  if (typeof obj.password !== 'string' || obj.password.length === 0 || obj.password.length > 128) {
    return { valid: false, error: 'Please enter your password.' };
  }
  return {
    valid: true,
    data: {
      email: rawEmail,
      password: obj.password,
    },
  };
}

export function sanitizeForgotPasswordInput(body: unknown): {
  valid: boolean;
  error?: string;
  data?: {
    email: string;
    newPassword: string;
  };
} {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, error: 'Please enter your email and a new password.' };
  }
  const obj = body as Record<string, unknown>;
  const rawEmail = clampString(obj.email, 254).toLowerCase();
  if (!rawEmail || !EMAIL_FORMAT_REGEX.test(rawEmail)) {
    return { valid: false, error: 'Please enter a valid email address.' };
  }
  if (typeof obj.newPassword !== 'string' || obj.newPassword.length === 0) {
    return { valid: false, error: 'Please enter a new password.' };
  }
  if (obj.newPassword.length < 6) {
    return { valid: false, error: 'New password must be at least 6 characters.' };
  }
  if (obj.newPassword.length > 128) {
    return { valid: false, error: 'New password must be 128 characters or fewer.' };
  }
  return {
    valid: true,
    data: {
      email: rawEmail,
      newPassword: obj.newPassword,
    },
  };
}


