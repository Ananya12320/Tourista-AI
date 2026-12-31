export const PRIMARY_CHAT_MODEL = 'gemini-3.5-flash-lite';
export const FALLBACK_CHAT_MODEL = 'gemini-helium';
export const CHAT_TIMEOUT_MS = 30_000;

export type SseEvent =
  | { type: 'status'; text: string }
  | { type: 'meta'; cached?: boolean; model?: string }
  | { type: 'place'; placeName: string | null }
  | { type: 'delta'; text: string }
  | { type: 'done'; reply: string; cached?: boolean; model?: string; placeName?: string | null }
  | { type: 'error'; error: string };

export function normalizeCacheKey(language: string | undefined, message: string): string {
  const lang = (language || 'en').trim().toLowerCase();
  const normMsg = message.trim().toLowerCase().replace(/\s+/g, ' ');
  return `${lang}::${normMsg}`;
}

export function formatSseEvent(event: SseEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

export function parseSseBuffer(buffer: string): {
  events: SseEvent[];
  remainder: string;
} {
  const events: SseEvent[] = [];
  const normalized = buffer.replace(/\r\n/g, '\n');
  const blocks = normalized.split('\n\n');
  const remainder = blocks.pop() ?? '';

  for (const block of blocks) {
    const lines = block.split('\n');
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr || jsonStr === '[DONE]') continue;
      try {
        const parsed = JSON.parse(jsonStr) as SseEvent;
        if (parsed && typeof parsed === 'object' && 'type' in parsed) {
          events.push(parsed);
        }
      } catch {
        // Ignore malformed partial chunk
      }
    }
  }

  return { events, remainder };
}

export function getFriendlyAiError(rawError: unknown): string {
  const msg =
    rawError instanceof Error
      ? rawError.message
      : typeof rawError === 'string'
        ? rawError
        : '';
  const lower = msg.toLowerCase();

  if (
    lower.includes('please enter a message') ||
    lower.includes('exceeds the 4,000-character')
  ) {
    return msg;
  }
  if (
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('aborted') ||
    lower.includes('504')
  ) {
    return 'TOURISTA AI took too long to respond (30s timeout). Please try again with a shorter question.';
  }
  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not configured') ||
    lower.includes('api key is not configured') ||
    lower.includes('gemini_api_key') ||
    (lower.includes('api key') && lower.includes('not configured'))
  ) {
    return 'AI service is not configured right now. Please verify GEMINI_API_KEY in Settings > Secrets or your deployment environment.';
  }
  if (lower.includes('permission_denied') || lower.includes('403')) {
    return 'Access to the AI model was denied. Please check your GEMINI_API_KEY permissions in Settings > Secrets.';
  }
  if (
    lower.includes('resource_exhausted') ||
    lower.includes('429') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return 'AI is busy right now due to rate limits. Please wait a few seconds and try again.';
  }
  if (lower.includes('404') || lower.includes('not_found') || lower.includes('no longer available')) {
    return 'The AI travel model is temporarily unavailable. Please try again in a moment.';
  }
  if (
    lower.includes('network') ||
    lower.includes('fetch failed') ||
    lower.includes('failed to fetch') ||
    lower.includes('econnreset')
  ) {
    return 'Connection lost while contacting TOURISTA AI. Please check your internet and try again.';
  }
  if (
    lower.includes('empty response') ||
    lower.includes('empty ai response')
  ) {
    return 'TOURISTA AI returned an empty response. Please try again.';
  }
  if (
    lower.includes('500') ||
    lower.includes('502') ||
    lower.includes('503') ||
    lower.includes('service unavailable') ||
    lower.includes('bad gateway') ||
    lower.includes('overloaded')
  ) {
    return 'TOURISTA AI is temporarily busy or unavailable on the server. Please try again in a moment.';
  }
  return 'Could not get a response from TOURISTA AI right now. Please try again.';
}

export function isSimpleTravelQuestion(message: string): boolean {
  const trimmed = message.trim();
  return trimmed.length <= 160;
}

const GENERAL_NON_PLACE_PATTERN =
  /^(hi|hii+|hello|hey|namaste|good\s+(morning|afternoon|evening|night)|thanks|thank\s+you|thx|ok|okay|sure|bye|who\s+are\s+you|what\s+can\s+you\s+do|help)\s*[!?.]*$/i;

const GENERIC_TRAVEL_ADVICE_PATTERN =
  /\b(what\s+(?:should(?:\s+(?:i|we|you))?|to)\s+pack|packing\s+list|luggage|baggage|passport|currency\s+exchange|sim\s+card|travel\s+insurance|flight\s+tips)\b/i;

/**
 * Returns true only when the user appears to ask about a place, city, destination,
 * trip, itinerary, hotel, restaurant, or nearby attractions — avoiding extra
 * Pinecone/MongoDB/place lookups on casual chat or general travel advice.
 */
export function shouldFetchPlaceOrTripContext(message: string): boolean {
  const trimmed = message.trim();
  if (trimmed.length < 3) return false;
  if (GENERAL_NON_PLACE_PATTERN.test(trimmed)) return false;
  if (
    GENERIC_TRAVEL_ADVICE_PATTERN.test(trimmed) &&
    !/\b(?:in|to|for|near|at|visit)\s+[A-Z][a-zA-Z]{2,}/.test(trimmed)
  ) {
    return false;
  }
  return true;
}
