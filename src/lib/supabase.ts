import { createClient } from '@supabase/supabase-js';

const DEFAULT_SUPABASE_URL = 'https://yykibdphdjblmeuwglwd.supabase.co';
const DEFAULT_SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_TXnN3b0lT8dnk8p-5cbEeg_doGzwnlC';

function stripQuotes(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/^['"]+|['"]+$/g, '').trim();
}

export function resolveSupabaseUrl(raw: unknown, fallback = DEFAULT_SUPABASE_URL): string {
  const cleaned = stripQuotes(raw);
  if (!cleaned || cleaned.includes('MY_SUPABASE')) {
    return fallback;
  }
  try {
    const parsed = new URL(cleaned);
    if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname) {
      return cleaned;
    }
  } catch {
    // Fall back to default URL when env value is not a valid HTTP(S) URL
  }
  return fallback;
}

export function resolveSupabaseKey(
  raw: unknown,
  fallback = DEFAULT_SUPABASE_PUBLISHABLE_KEY,
): string {
  const cleaned = stripQuotes(raw);
  if (!cleaned || cleaned.includes('MY_SUPABASE') || cleaned.length < 16) {
    return fallback;
  }
  return cleaned;
}

export const SUPABASE_URL = resolveSupabaseUrl(import.meta.env.VITE_SUPABASE_URL);
export const SUPABASE_PUBLISHABLE_KEY = resolveSupabaseKey(
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
);

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
