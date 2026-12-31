import { CurrencyCode, TravelStyle } from '../types';
import {
  CHAT_TIMEOUT_MS,
  getFriendlyAiError,
  normalizeCacheKey,
  parseSseBuffer,
} from '../utils/chatStream';
import {
  CLIENT_CACHE_TTL_MS,
  getCachedValue,
  setCachedValue,
} from '../utils/clientCache';

export interface AiChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface SendChatMessagePayload {
  message: string;
  history: AiChatTurn[];
  language?: string;
  preferences?: {
    currency?: CurrencyCode;
    travelStyle?: TravelStyle;
    homeAirport?: string;
  };
}

export interface StreamChatOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  onDelta: (chunk: string, fullText: string) => void;
  onStatus?: (text: string) => void;
  onMeta?: (meta: { cached?: boolean; model?: string }) => void;
  onPlace?: (placeName: string | null) => void;
}

export interface SendChatMessageResult {
  reply: string;
  cached?: boolean;
  placeName?: string | null;
}

interface CachedChatEntry {
  reply: string;
  placeName: string | null;
}

export async function streamChatMessage(
  payload: SendChatMessagePayload,
  options: StreamChatOptions,
): Promise<SendChatMessageResult> {
  const canUseCache = payload.history.length === 0;
  const cacheCurrency = payload.preferences?.currency ?? 'INR';
  const cacheKey = `v3::${cacheCurrency}::${normalizeCacheKey(payload.language, payload.message)}`;

  if (canUseCache) {
    const cached = getCachedValue<CachedChatEntry>('chat', cacheKey, CLIENT_CACHE_TTL_MS);
    if (cached && cached.reply) {
      options.onMeta?.({ cached: true });
      if (cached.placeName) {
        options.onPlace?.(cached.placeName);
      }
      options.onDelta(cached.reply, cached.reply);
      return { reply: cached.reply, cached: true, placeName: cached.placeName };
    }
  }

  const timeoutMs = options.timeoutMs ?? CHAT_TIMEOUT_MS;
  const timeoutController = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    timeoutController.abort();
  }, timeoutMs);

  const forwardAbort = () => timeoutController.abort();
  if (options.signal) {
    if (options.signal.aborted) {
      clearTimeout(timer);
      throw new DOMException('Aborted', 'AbortError');
    }
    options.signal.addEventListener('abort', forwardAbort, { once: true });
  }

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify(payload),
      signal: timeoutController.signal,
    });

    const contentType = response.headers.get('content-type') || '';

    if (!response.ok) {
      let errorMessage = `Request failed with status ${response.status}.`;
      try {
        const errData = (await response.json()) as { error?: string };
        if (errData.error) errorMessage = errData.error;
      } catch {
        // Keep status fallback
      }
      if (response.status === 400 && errorMessage) {
        throw new Error(errorMessage);
      }
      throw new Error(getFriendlyAiError(errorMessage));
    }

    // Standard JSON fallback support
    if (!contentType.includes('text/event-stream') || !response.body) {
      const data = (await response.json()) as { reply?: string; error?: string };
      if (!data.reply) {
        throw new Error(getFriendlyAiError(data.error || 'Empty AI response'));
      }
      if (canUseCache) {
        setCachedValue<CachedChatEntry>('chat', cacheKey, {
          reply: data.reply,
          placeName: null,
        });
      }
      options.onDelta(data.reply, data.reply);
      return { reply: data.reply, cached: false };
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullText = '';
    let isCached = false;
    let detectedPlaceName: string | null = null;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const { events, remainder } = parseSseBuffer(buffer);
      buffer = remainder;

      for (const evt of events) {
        if (evt.type === 'status') {
          options.onStatus?.(evt.text);
        } else if (evt.type === 'meta') {
          isCached = Boolean(evt.cached);
          options.onMeta?.({ cached: evt.cached, model: evt.model });
        } else if (evt.type === 'place') {
          detectedPlaceName = evt.placeName;
          options.onPlace?.(evt.placeName);
        } else if (evt.type === 'delta' && evt.text) {
          fullText += evt.text;
          options.onDelta(evt.text, fullText);
        } else if (evt.type === 'error') {
          throw new Error(evt.error || getFriendlyAiError('stream error'));
        } else if (evt.type === 'done') {
          if (evt.reply && evt.reply.length >= fullText.length) {
            fullText = evt.reply;
          }
          if (typeof evt.cached === 'boolean') isCached = evt.cached;
          if (evt.placeName !== undefined && evt.placeName !== null) {
            detectedPlaceName = evt.placeName;
            options.onPlace?.(evt.placeName);
          }
        }
      }
    }

    // Flush any remaining buffered SSE block
    if (buffer.trim()) {
      const { events } = parseSseBuffer(buffer + '\n\n');
      for (const evt of events) {
        if (evt.type === 'status') {
          options.onStatus?.(evt.text);
        } else if (evt.type === 'place') {
          detectedPlaceName = evt.placeName;
          options.onPlace?.(evt.placeName);
        } else if (evt.type === 'delta' && evt.text) {
          fullText += evt.text;
          options.onDelta(evt.text, fullText);
        } else if (evt.type === 'error') {
          throw new Error(evt.error || getFriendlyAiError('stream error'));
        } else if (evt.type === 'done') {
          if (evt.reply && evt.reply.length >= fullText.length) {
            fullText = evt.reply;
          }
          if (evt.placeName) {
            detectedPlaceName = evt.placeName;
            options.onPlace?.(evt.placeName);
          }
        }
      }
    }

    const cleaned = fullText.trim();
    if (!cleaned) {
      throw new Error(getFriendlyAiError('empty response'));
    }

    if (canUseCache) {
      setCachedValue<CachedChatEntry>('chat', cacheKey, {
        reply: cleaned,
        placeName: detectedPlaceName,
      });
    }
    return { reply: cleaned, cached: isCached, placeName: detectedPlaceName };
  } catch (err) {
    if (timedOut) {
      throw new Error(getFriendlyAiError('Request timed out after 30 seconds.'));
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw err;
    }
    throw new Error(err instanceof Error ? err.message : getFriendlyAiError(err));
  } finally {
    clearTimeout(timer);
    if (options.signal) {
      options.signal.removeEventListener('abort', forwardAbort);
    }
  }
}

export async function sendChatMessage(
  payload: SendChatMessagePayload,
): Promise<SendChatMessageResult> {
  return streamChatMessage(payload, {
    onDelta: () => {},
  });
}
