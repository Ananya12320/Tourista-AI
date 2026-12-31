import crypto from 'node:crypto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { NextFunction, Request, Response } from 'express';
import { connectToDatabase, getCollections } from './mongodb.js';
import { parseBearerToken, parseCookieHeader, sanitizeMongoError } from './validation.js';

export const ADMIN_EMAIL = 'anuteli386@gmail.com';
export const SESSION_COOKIE_NAME = 'tourista_session';
export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days

const DEFAULT_SUPABASE_URL = 'https://yykibdphdjblmeuwglwd.supabase.co';
const DEFAULT_SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_TXnN3b0lT8dnk8p-5cbEeg_doGzwnlC';

export interface SessionAuthUser {
  uid: string;
  email: string;
  name: string;
  role: 'admin' | 'user';
}

export interface AuthenticatedRequest extends Request {
  authUser?: SessionAuthUser;
}

interface SessionTokenPayload {
  uid: string;
  email: string;
  name: string;
  role: 'admin' | 'user';
  iat: number;
  exp: number;
}

declare global {
  var __touristaSessionSecret: string | undefined;
  var __touristaSupabaseServerClient: SupabaseClient | undefined;
}

function sanitizeSupabaseUrl(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().replace(/^['"]+|['"]+$/g, '').trim();
  if (!cleaned || cleaned.includes('MY_SUPABASE')) return fallback;
  try {
    const parsed = new URL(cleaned);
    if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname) {
      return cleaned;
    }
  } catch {
    // Invalid URL; fall back safely
  }
  return fallback;
}

function sanitizeSupabaseKey(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().replace(/^['"]+|['"]+$/g, '').trim();
  if (!cleaned || cleaned.includes('MY_SUPABASE') || cleaned.length < 16) return fallback;
  return cleaned;
}

function getSupabaseServerClient(): SupabaseClient {
  if (!globalThis.__touristaSupabaseServerClient) {
    const url = sanitizeSupabaseUrl(
      process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
      DEFAULT_SUPABASE_URL,
    );
    const key = sanitizeSupabaseKey(
      process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      DEFAULT_SUPABASE_PUBLISHABLE_KEY,
    );

    globalThis.__touristaSupabaseServerClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
  return globalThis.__touristaSupabaseServerClient;
}

function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (!globalThis.__touristaSessionSecret) {
    const seedMaterial = [
      process.env.MONGODB_URI?.trim() || '',
      process.env.GEMINI_API_KEY?.trim() || '',
      process.env.PINECONE_API_KEY?.trim() || '',
    ]
      .filter(Boolean)
      .join('|');

    globalThis.__touristaSessionSecret = seedMaterial
      ? crypto
          .createHmac('sha256', 'tourista-session-v1')
          .update(seedMaterial)
          .digest('hex')
      : crypto.randomBytes(32).toString('hex');
  }
  return globalThis.__touristaSessionSecret;
}

export function signSessionToken(user: SessionAuthUser): string {
  const now = Date.now();
  const payload: SessionTokenPayload = {
    uid: user.uid,
    email: user.email,
    name: user.name,
    role: user.role,
    iat: now,
    exp: now + SESSION_MAX_AGE_SECONDS * 1000,
  };
  const payloadEncoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadEncoded)
    .digest('base64url');
  return `${payloadEncoded}.${signature}`;
}

export function verifySessionToken(token: string | null): SessionTokenPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadEncoded, sigEncoded] = parts;
  if (!payloadEncoded || !sigEncoded) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadEncoded)
    .digest();

  let providedSig: Buffer;
  try {
    providedSig = Buffer.from(sigEncoded, 'base64url');
  } catch {
    return null;
  }

  if (providedSig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(providedSig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadEncoded, 'base64url').toString('utf8'),
    ) as SessionTokenPayload;
    if (
      !parsed ||
      typeof parsed.uid !== 'string' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function verifySupabaseBearerToken(
  token: string | null,
): Promise<SessionAuthUser | null> {
  if (!token) return null;
  try {
    const supabase = getSupabaseServerClient();
    const { data, error } = await Promise.race([
      supabase.auth.getUser(token),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Supabase auth verification timed out')), 5000),
      ),
    ]);
    if (error || !data?.user) {
      return null;
    }
    const sbUser = data.user;
    const email = (sbUser.email || '').trim().toLowerCase();
    const metadata = (sbUser.user_metadata || {}) as Record<string, unknown>;
    const name =
      (typeof metadata.full_name === 'string' && metadata.full_name.trim()) ||
      (typeof metadata.display_name === 'string' && metadata.display_name.trim()) ||
      (typeof metadata.name === 'string' && metadata.name.trim()) ||
      email.split('@')[0] ||
      'Traveler';
    const role: 'admin' | 'user' =
      email === ADMIN_EMAIL.toLowerCase() ? 'admin' : 'user';

    return {
      uid: sbUser.id,
      email,
      name,
      role,
    };
  } catch {
    return null;
  }
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = req.headers['x-forwarded-proto'];
  if (typeof forwardedProto === 'string') {
    return forwardedProto.split(',')[0]?.trim().toLowerCase() === 'https';
  }
  return Boolean(req.secure);
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
    'Path=/',
    'HttpOnly',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) {
    parts.push('Secure', 'Partitioned');
  }
  res.append('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Max-Age=0',
    'Path=/',
    'HttpOnly',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) {
    parts.push('Secure', 'Partitioned');
  }
  res.append('Set-Cookie', parts.join('; '));
}

export function requireCsrfProtection(req: Request, res: Response): boolean {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return true;
  }
  if (parseBearerToken(req.headers.authorization)) {
    return true;
  }
  const xRequestedWith = req.headers['x-requested-with'];
  if (typeof xRequestedWith === 'string' && xRequestedWith.toLowerCase() === 'xmlhttprequest') {
    return true;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString();
  if (typeof origin === 'string' && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      // Invalid Origin header
    }
  }
  if (req.headers['sec-fetch-site'] === 'same-origin') {
    return true;
  }
  res.status(403).json({ error: 'Cross-site request blocked.' });
  return false;
}

async function resolveOrSyncMongoProfile(baseUser: SessionAuthUser): Promise<{
  blocked: boolean;
  user: SessionAuthUser;
  profile: Record<string, unknown>;
  privateInfo: Record<string, unknown> | null;
}> {
  const defaultProfile: Record<string, unknown> = {
    uid: baseUser.uid,
    displayName: baseUser.name,
    email: baseUser.email,
    role: baseUser.role,
    isBlocked: false,
    preferredCurrency: 'INR',
    travelStyle: 'balanced',
    homeAirport: '',
  };
  const defaultPrivate: Record<string, unknown> = {
    uid: baseUser.uid,
    email: baseUser.email,
  };

  try {
    const { db } = await connectToDatabase();
    const { users, userPrivateInfo } = getCollections(db);

    let profileDoc = (await users.findOne(
      { uid: baseUser.uid },
      { projection: { _id: 0, passwordHash: 0 } },
    )) as Record<string, unknown> | null;

    if (!profileDoc && baseUser.email) {
      profileDoc = (await users.findOne(
        { email: baseUser.email },
        { projection: { _id: 0, passwordHash: 0 } },
      )) as Record<string, unknown> | null;
    }

    if (!profileDoc) {
      const now = new Date();
      const newProfile = {
        ...defaultProfile,
        createdAt: now,
        updatedAt: now,
      };
      const newPrivate = {
        ...defaultPrivate,
        updatedAt: now,
      };
      await Promise.all([
        users.updateOne(
          { uid: baseUser.uid },
          { $setOnInsert: newProfile },
          { upsert: true },
        ),
        userPrivateInfo.updateOne(
          { uid: baseUser.uid },
          { $setOnInsert: newPrivate },
          { upsert: true },
        ),
      ]);
      profileDoc = newProfile;
    }

    if (profileDoc.isBlocked === true) {
      return {
        blocked: true,
        user: baseUser,
        profile: profileDoc,
        privateInfo: null,
      };
    }

    const email =
      typeof profileDoc.email === 'string' && profileDoc.email
        ? profileDoc.email
        : baseUser.email;
    const displayName =
      typeof profileDoc.displayName === 'string' && profileDoc.displayName
        ? profileDoc.displayName
        : baseUser.name;
    const role: 'admin' | 'user' =
      profileDoc.role === 'admin' || email.toLowerCase() === ADMIN_EMAIL.toLowerCase()
        ? 'admin'
        : 'user';

    const privateDoc = (await userPrivateInfo.findOne(
      { uid: baseUser.uid },
      { projection: { _id: 0 } },
    )) as Record<string, unknown> | null;

    return {
      blocked: false,
      user: {
        uid: typeof profileDoc.uid === 'string' && profileDoc.uid ? profileDoc.uid : baseUser.uid,
        email,
        name: displayName,
        role,
      },
      profile: profileDoc,
      privateInfo: privateDoc ?? defaultPrivate,
    };
  } catch (err) {
    console.warn('[SessionAuth] MongoDB profile sync skipped:', sanitizeMongoError(err));
    return {
      blocked: false,
      user: baseUser,
      profile: defaultProfile,
      privateInfo: defaultPrivate,
    };
  }
}

export async function getAuthenticatedSessionUser(
  req: Request,
): Promise<{
  blocked?: boolean;
  user: SessionAuthUser;
  profile: Record<string, unknown>;
  privateInfo: Record<string, unknown> | null;
} | null> {
  const bearerToken = parseBearerToken(req.headers.authorization);
  if (bearerToken) {
    const sbUser = await verifySupabaseBearerToken(bearerToken);
    if (!sbUser) return null;
    return resolveOrSyncMongoProfile(sbUser);
  }

  const cookieToken = parseCookieHeader(req.headers.cookie, SESSION_COOKIE_NAME);
  const payload = verifySessionToken(cookieToken);
  if (!payload) return null;

  return resolveOrSyncMongoProfile({
    uid: payload.uid,
    email: payload.email,
    name: payload.name,
    role: payload.role,
  });
}

export async function requireSessionAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!requireCsrfProtection(req, res)) {
    return;
  }

  const bearerToken = parseBearerToken(req.headers.authorization);
  let verifiedUser: SessionAuthUser | null = null;

  if (bearerToken) {
    verifiedUser = await verifySupabaseBearerToken(bearerToken);
    if (!verifiedUser) {
      res.status(401).json({ error: 'Session expired. Please sign in again.' });
      return;
    }
  } else {
    const cookieToken = parseCookieHeader(req.headers.cookie, SESSION_COOKIE_NAME);
    const payload = verifySessionToken(cookieToken);
    if (payload) {
      verifiedUser = {
        uid: payload.uid,
        email: payload.email,
        name: payload.name,
        role: payload.role,
      };
    }
  }

  if (!verifiedUser) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }

  const resolved = await resolveOrSyncMongoProfile(verifiedUser);
  if (resolved.blocked) {
    clearSessionCookie(req, res);
    res.status(403).json({ error: 'Your account has been blocked by an administrator.' });
    return;
  }

  req.authUser = resolved.user;
  next();
}

export function requireAdminAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const email = req.authUser?.email?.toLowerCase() || '';
  if (email !== ADMIN_EMAIL.toLowerCase() && req.authUser?.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges are required.' });
    return;
  }
  next();
}
