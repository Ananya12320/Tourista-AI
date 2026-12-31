import express from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  CHAT_TIMEOUT_MS,
  FALLBACK_CHAT_MODEL,
  PRIMARY_CHAT_MODEL,
  formatSseEvent,
  getFriendlyAiError,
  isSimpleTravelQuestion,
  normalizeCacheKey,
} from '../utils/chatStream.js';
import {
  NearbyPlacesResult,
  extractJsonFromText,
  sanitizeNearbyPlacesData,
} from '../utils/nearbyPlaces.js';
import {
  GeoCoordinates,
  PlaceCardData,
  buildUnsplashFallbackUrl,
  parsePlaceDetectionJson,
  shouldSkipPlaceDetection,
} from '../utils/placeCard.js';
import { createDbRouter } from './dbRoutes.js';
import { searchPlacesWithPineconeOrFallback } from './pinecone.js';
import { formatPlacesRagContext } from './pineconeHelpers.js';

const MODEL_CANDIDATES = [PRIMARY_CHAT_MODEL, FALLBACK_CHAT_MODEL];

const MAX_CACHE_ENTRIES = 120;
const CACHE_TTL_MS = 15 * 60 * 1000;
const chatCache = new Map<string, { reply: string; placeName: string | null; timestamp: number }>();
const placesCache = new Map<string, { data: NearbyPlacesResult; timestamp: number }>();
const PLACES_CACHE_TTL_MS = 30 * 60 * 1000;
const geocodeCache = new Map<string, { coords: GeoCoordinates | null; timestamp: number }>();
const placeCardCache = new Map<string, { data: PlaceCardData; timestamp: number }>();
const PLACE_CARD_CACHE_TTL_MS = 60 * 60 * 1000;

const BASE_SYSTEM_INSTRUCTION = [
  'You are TOURISTA AI, a friendly, concise personal AI travel companion.',
  'Start with a short, clear, direct answer right away (3-6 concise bullet points or 2 short paragraphs first).',
  'Organize itineraries, must-visit sights, and rough cost ranges cleanly with bold titles and bullets.',
  'Whenever you mention budgets, prices, or cost ranges, ALWAYS show Indian Rupees (INR, ₹) first followed by the approximate USD ($) amount in brackets — for example: ₹3,500 - ₹7,500 ($40 - $90).',
  'Focus on practical planning, timing, logistics, and local insights. Avoid fluff and keep replies crisp and fast to read.',
].join(' ');

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatRequestBody {
  message?: unknown;
  history?: unknown;
  language?: unknown;
  preferences?: {
    currency?: unknown;
    travelStyle?: unknown;
    homeAirport?: unknown;
  };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function setCachedReply(key: string, reply: string, placeName: string | null = null) {
  if (chatCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = chatCache.keys().next().value;
    if (oldestKey) chatCache.delete(oldestKey);
  }
  chatCache.set(key, { reply, placeName, timestamp: Date.now() });
}

function extractInteractionText(response: unknown): string {
  if (!response || typeof response !== 'object') return '';
  if ('output_text' in response && typeof (response as { output_text?: unknown }).output_text === 'string') {
    return (response as { output_text: string }).output_text;
  }
  if ('steps' in response && Array.isArray((response as { steps?: unknown[] }).steps)) {
    let text = '';
    for (const step of (response as { steps: unknown[] }).steps) {
      if (
        step &&
        typeof step === 'object' &&
        'type' in step &&
        (step as { type?: unknown }).type === 'model_output' &&
        'content' in step &&
        Array.isArray((step as { content?: unknown[] }).content)
      ) {
        for (const part of (step as { content: unknown[] }).content) {
          if (
            part &&
            typeof part === 'object' &&
            'type' in part &&
            (part as { type?: unknown }).type === 'text' &&
            'text' in part &&
            typeof (part as { text?: unknown }).text === 'string'
          ) {
            text += (part as { text: string }).text;
          }
        }
      }
    }
    return text;
  }
  return '';
}

async function detectPlaceName(ai: GoogleGenAI, message: string): Promise<string | null> {
  if (shouldSkipPlaceDetection(message)) return null;
  try {
    const prompt = `Extract the main real-world travel place name (city, village, temple, waterfall, monument, beach, country, or landmark) from the user's message.
Return ONLY raw JSON: {"placeName": "Place Name"} or {"placeName": null}.
Examples:
- "tell me about Hampi temple" -> {"placeName": "Hampi"}
- "best time to visit Manali" -> {"placeName": "Manali"}
- "Gokak Falls" -> {"placeName": "Gokak Falls"}
- "Taj Mahal" -> {"placeName": "Taj Mahal"}
- "best food and restaurants near Paris" -> {"placeName": "Paris"}
- "hi" -> {"placeName": null}
- "thank you" -> {"placeName": null}
- "what should I pack for a trip" -> {"placeName": null}
- "Review my estimated travel budget" -> {"placeName": null}

User message: "${message.replace(/"/g, "'").slice(0, 300)}"`;

    const response = await Promise.race([
      ai.interactions.create({
        model: PRIMARY_CHAT_MODEL,
        input: prompt,
        store: false,
        generation_config: {
          max_output_tokens: 48,
          thinking_level: 'minimal',
        },
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('place detect timeout')), 10_000),
      ),
    ]);
    return parsePlaceDetectionJson(extractInteractionText(response));
  } catch {
    return null;
  }
}

async function fetchNominatimCoords(query: string): Promise<GeoCoordinates | null> {
  const clean = query.trim();
  if (!clean) return null;
  const cacheKey = clean.toLowerCase();
  const cached = geocodeCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < PLACE_CARD_CACHE_TTL_MS) {
    return cached.coords;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(clean)}`;
    const resp = await fetch(url, {
      headers: {
        'User-Agent': 'TouristaAI/1.0 (https://tourista.ai; travel-companion)',
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!resp.ok) return null;
    const rows = (await resp.json()) as Array<{
      lat?: string;
      lon?: string;
      display_name?: string;
    }>;
    const first = Array.isArray(rows) ? rows[0] : undefined;
    const lat = first?.lat ? Number(first.lat) : NaN;
    const lng = first?.lon ? Number(first.lon) : NaN;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      geocodeCache.set(cacheKey, { coords: null, timestamp: Date.now() });
      return null;
    }
    const coords: GeoCoordinates = {
      lat,
      lng,
      displayName: first?.display_name || clean,
    };
    if (geocodeCache.size >= 150) {
      const oldest = geocodeCache.keys().next().value;
      if (oldest) geocodeCache.delete(oldest);
    }
    geocodeCache.set(cacheKey, { coords, timestamp: Date.now() });
    return coords;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchWikipediaSummary(
  placeName: string,
): Promise<{
  imageUrl: string | null;
  summary: string | null;
  title?: string;
  lat?: number | null;
  lng?: number | null;
}> {
  const tryRestSummary = async (title: string) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.trim().replace(/\s+/g, '_'))}`;
      const resp = await fetch(url, {
        headers: {
          'User-Agent': 'TouristaAI/1.0 (https://tourista.ai; travel-companion)',
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      if (!resp.ok) return null;
      const data = (await resp.json()) as {
        type?: string;
        title?: string;
        extract?: string;
        thumbnail?: { source?: string };
        originalimage?: { source?: string };
        coordinates?: { lat?: number; lon?: number };
      };
      if (data.type === 'disambiguation') return null;
      const imageUrl = data.thumbnail?.source || data.originalimage?.source || null;
      const lat =
        typeof data.coordinates?.lat === 'number' && Number.isFinite(data.coordinates.lat)
          ? data.coordinates.lat
          : null;
      const lng =
        typeof data.coordinates?.lon === 'number' && Number.isFinite(data.coordinates.lon)
          ? data.coordinates.lon
          : null;
      return {
        imageUrl: imageUrl && imageUrl.startsWith('https://') ? imageUrl : null,
        summary: typeof data.extract === 'string' ? data.extract.slice(0, 260) : null,
        title: data.title,
        lat,
        lng,
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };

  const direct = await tryRestSummary(placeName);
  if (direct?.imageUrl) return direct;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(placeName)}&limit=4&namespace=0&format=json`;
    const resp = await fetch(searchUrl, {
      headers: {
        'User-Agent': 'TouristaAI/1.0 (https://tourista.ai; travel-companion)',
      },
      signal: controller.signal,
    });
    if (resp.ok) {
      const data = (await resp.json()) as [string, string[]];
      const titles = Array.isArray(data?.[1]) ? data[1] : [];
      for (const candidate of titles) {
        if (candidate.toLowerCase() === placeName.trim().toLowerCase()) continue;
        const resolved = await tryRestSummary(candidate);
        if (resolved?.imageUrl) return resolved;
      }
      if (!direct && titles[0]) {
        const first = await tryRestSummary(titles[0]);
        if (first) return first;
      }
    }
  } catch {
    // ignore fallback errors
  } finally {
    clearTimeout(timer);
  }

  return direct ?? { imageUrl: null, summary: null };
}

function sanitizeHistory(rawHistory: unknown): ChatTurn[] {
  if (!Array.isArray(rawHistory)) return [];
  const validTurns: ChatTurn[] = [];
  for (const item of rawHistory.slice(-10)) {
    if (
      item &&
      typeof item === 'object' &&
      'role' in item &&
      'content' in item &&
      (item.role === 'user' || item.role === 'assistant') &&
      typeof item.content === 'string'
    ) {
      const trimmed = item.content.trim();
      if (trimmed.length > 0 && trimmed.length <= 4000) {
        validTurns.push({ role: item.role, content: trimmed });
      }
    }
  }
  return validTurns;
}

function buildSystemInstruction(
  lang?: unknown,
  prefs?: ChatRequestBody['preferences'],
  isSimple?: boolean,
  ragContext?: string,
): string {
  let langInstruction = 'Respond in clear and simple English.';
  if (lang === 'kn') {
    langInstruction =
      'CRITICAL REQUIREMENT: Respond entirely in natural, fluent Kannada script (ಕನ್ನಡ ಲಿಪಿ). Use proper Kannada phrasing for destinations, attractions, and advice.';
  } else if (lang === 'hi') {
    langInstruction =
      'CRITICAL REQUIREMENT: Respond entirely in natural, fluent Hindi Devanagari script (हिंदी लिपि). Use proper Hindi phrasing for destinations, attractions, and advice.';
  }

  const lengthRule = isSimple
    ? ' Keep the response concise and easy to scan (under ~180 words unless an itinerary was explicitly requested).'
    : ' Lead with a crisp summary first, then structured bullet points.';

  const details: string[] = [];
  const preferredCurrency =
    prefs &&
    typeof prefs === 'object' &&
    typeof prefs.currency === 'string' &&
    /^[A-Z]{3}$/.test(prefs.currency)
      ? prefs.currency
      : 'INR';
  details.push(`Preferred currency: ${preferredCurrency} (always show INR ₹ first, then USD $ in brackets)`);

  if (prefs && typeof prefs === 'object') {
    if (typeof prefs.travelStyle === 'string' && prefs.travelStyle.length <= 32) {
      details.push(`Preferred travel style: ${prefs.travelStyle}`);
    }
    if (
      typeof prefs.homeAirport === 'string' &&
      prefs.homeAirport.trim().length > 0 &&
      prefs.homeAirport.length <= 16
    ) {
      details.push(`Home airport: ${prefs.homeAirport.trim()}`);
    }
  }

  const contextPart = details.length > 0 ? ` User context: ${details.join('; ')}.` : '';
  const ragPart = ragContext ? `\n\n${ragContext}` : '';
  return `${BASE_SYSTEM_INSTRUCTION}${lengthRule} Language instruction: ${langInstruction}${contextPart}${ragPart}`;
}

function buildInteractionInput(history: ChatTurn[], message: string) {
  if (history.length === 0) return message;
  return [
    ...history.map((turn) => ({
      type: (turn.role === 'user' ? 'user_input' : 'model_output') as
        | 'user_input'
        | 'model_output',
      content: [{ type: 'text' as const, text: turn.content }],
    })),
    {
      type: 'user_input' as const,
      content: [{ type: 'text' as const, text: message }],
    },
  ];
}

function isClientConnected(res: express.Response): boolean {
  return !res.writableEnded && !res.destroyed;
}

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', createDbRouter());

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'tourista-ai',
      model: PRIMARY_CHAT_MODEL,
      geminiConfigured: Boolean(getGeminiClient()),
      cacheSize: chatCache.size,
    });
  });

  app.post('/api/chat', async (req, res) => {
    try {
      const body = (req.body ?? {}) as ChatRequestBody;
      const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';

      if (!rawMessage) {
        res.status(400).json({ error: 'Please enter a message before sending.' });
        return;
      }

      if (rawMessage.length > 4000) {
        res.status(400).json({ error: 'Message exceeds the 4,000-character limit.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const lang = typeof body.language === 'string' ? body.language : 'en';
      const history = sanitizeHistory(body.history);
      const preferredCurrency =
        body.preferences &&
        typeof body.preferences === 'object' &&
        typeof body.preferences.currency === 'string' &&
        /^[A-Z]{3}$/.test(body.preferences.currency)
          ? body.preferences.currency
          : 'INR';
      const cacheKey = `v3::${preferredCurrency}::${normalizeCacheKey(lang, rawMessage)}`;
      const canUseCache = history.length === 0;

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      const writeEvent = (event: Parameters<typeof formatSseEvent>[0]) => {
        if (isClientConnected(res)) {
          res.write(formatSseEvent(event));
        }
      };

      if (canUseCache) {
        const cached = chatCache.get(cacheKey);
        if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
          writeEvent({ type: 'meta', cached: true, model: PRIMARY_CHAT_MODEL });
          if (cached.placeName) {
            writeEvent({ type: 'place', placeName: cached.placeName });
          }
          writeEvent({ type: 'delta', text: cached.reply });
          writeEvent({
            type: 'done',
            reply: cached.reply,
            cached: true,
            model: PRIMARY_CHAT_MODEL,
            placeName: cached.placeName,
          });
          res.end();
          return;
        }
      }

      let clientAborted = false;
      const markAborted = () => {
        if (!res.writableEnded) {
          clientAborted = true;
        }
      };
      res.on('close', markAborted);

      let detectedPlaceName: string | null = null;
      const placeDetectPromise = detectPlaceName(ai, rawMessage)
        .then((name) => {
          detectedPlaceName = name;
          if (name && !clientAborted && isClientConnected(res)) {
            writeEvent({ type: 'place', placeName: name });
          }
          return name;
        })
        .catch(() => null);

      let ragContext = '';
      if (!shouldSkipPlaceDetection(rawMessage)) {
        const ragResult = await Promise.race([
          searchPlacesWithPineconeOrFallback(rawMessage, 5).catch(() => ({
            source: 'none' as const,
            places: [],
          })),
          new Promise<{ source: 'none'; places: [] }>((resolve) =>
            setTimeout(() => resolve({ source: 'none', places: [] }), 3500),
          ),
        ]);
        if (ragResult.source !== 'none' && ragResult.places.length > 0) {
          ragContext = formatPlacesRagContext(ragResult.places, ragResult.source);
        }
      }

      const isSimple = isSimpleTravelQuestion(rawMessage);
      const systemInstruction = buildSystemInstruction(
        lang,
        body.preferences,
        isSimple,
        ragContext,
      );
      const interactionInput = buildInteractionInput(history, rawMessage);

      let fullReply = '';
      let lastError: unknown = null;
      const deadline = Date.now() + CHAT_TIMEOUT_MS;

      const remainingMs = () => Math.max(0, deadline - Date.now());

      for (let attempt = 0; attempt < MODEL_CANDIDATES.length; attempt += 1) {
        if (clientAborted || !isClientConnected(res)) break;

        const modelId = MODEL_CANDIDATES[attempt];
        const budgetMs = remainingMs();
        if (budgetMs < 500) {
          lastError = new Error('Request timed out after 30 seconds.');
          break;
        }

        let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
        const attemptController = new AbortController();

        const onClientClose = () => {
          if (!res.writableEnded) attemptController.abort();
        };
        res.once('close', onClientClose);

        try {
          timeoutHandle = setTimeout(() => {
            attemptController.abort();
          }, budgetMs);

          writeEvent({ type: 'meta', cached: false, model: modelId });

          const streamPromise = ai.interactions.create({
            model: modelId,
            input: interactionInput,
            system_instruction: systemInstruction,
            stream: true,
            store: false,
            generation_config: {
              max_output_tokens: isSimple ? 700 : 1024,
              thinking_level: 'minimal',
            },
          });

          const timeoutPromise = new Promise<never>((_, reject) => {
            const id = setTimeout(() => {
              reject(new Error('Request timed out after 30 seconds.'));
            }, budgetMs);
            attemptController.signal.addEventListener('abort', () => clearTimeout(id), {
              once: true,
            });
          });

          const stream = await Promise.race([streamPromise, timeoutPromise]);

          for await (const event of stream) {
            if (clientAborted || attemptController.signal.aborted || !isClientConnected(res)) {
              break;
            }
            if (event.event_type === 'step.delta' && event.delta.type === 'text') {
              const text = event.delta.text;
              if (text) {
                fullReply += text;
                writeEvent({ type: 'delta', text });
              }
            } else if (
              event.event_type === 'interaction.completed' &&
              !fullReply.trim() &&
              'interaction' in event
            ) {
              const completedText = extractInteractionText(
                (event as { interaction?: unknown }).interaction,
              );
              if (completedText.trim()) {
                fullReply += completedText;
                writeEvent({ type: 'delta', text: completedText });
              }
            } else if ((event as { event_type?: string }).event_type === 'error') {
              const streamErr = (event as { error?: { message?: string } }).error?.message;
              throw new Error(streamErr || 'The AI stream reported an error.');
            }
          }

          if (fullReply.trim().length > 0) {
            const cleaned = fullReply.trim();
            await Promise.race([
              placeDetectPromise,
              new Promise<null>((resolve) => setTimeout(() => resolve(null), 6000)),
            ]);
            if (canUseCache) {
              setCachedReply(cacheKey, cleaned, detectedPlaceName);
            }
            writeEvent({
              type: 'done',
              reply: cleaned,
              cached: false,
              model: modelId,
              placeName: detectedPlaceName,
            });
            lastError = null;
            break;
          }

          if (clientAborted) {
            break;
          }

          throw new Error('The AI model returned an empty response.');
        } catch (error) {
          lastError = error;
          if (fullReply.trim().length > 0) {
            writeEvent({
              type: 'done',
              reply: fullReply.trim(),
              cached: false,
              model: modelId,
            });
            lastError = null;
            break;
          }
          console.warn(
            `[TOURISTA AI] Attempt ${attempt + 1} (${modelId}) failed:`,
            error instanceof Error ? error.message : error,
          );
        } finally {
          if (timeoutHandle) clearTimeout(timeoutHandle);
          res.off('close', onClientClose);
        }
      }

      res.off('close', markAborted);

      if (lastError && !clientAborted && isClientConnected(res)) {
        writeEvent({ type: 'error', error: getFriendlyAiError(lastError) });
      }

      if (isClientConnected(res)) {
        res.end();
      }
    } catch (unexpectedError) {
      console.warn(
        '[TOURISTA AI] /api/chat unexpected error:',
        unexpectedError instanceof Error ? unexpectedError.message : unexpectedError,
      );
      if (!res.headersSent) {
        res.status(503).json({ error: getFriendlyAiError(unexpectedError) });
        return;
      }
      if (isClientConnected(res)) {
        res.write(formatSseEvent({ type: 'error', error: getFriendlyAiError(unexpectedError) }));
        res.end();
      }
    }
  });

  app.post('/api/places', async (req, res) => {
    try {
      const body = (req.body ?? {}) as { query?: unknown; language?: unknown };
      const rawQuery = typeof body.query === 'string' ? body.query.trim() : '';

      if (!rawQuery || rawQuery.length < 2 || rawQuery.length > 80) {
        res.json({ found: false });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          found: false,
          error: 'AI service is not configured right now.',
        });
        return;
      }

      const lang = typeof body.language === 'string' ? body.language : 'en';
      const cacheKey = `${lang}::${rawQuery.toLowerCase().replace(/\s+/g, ' ')}`;
      const cached = placesCache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < PLACES_CACHE_TTL_MS) {
        res.json({ found: true, data: cached.data, cached: true });
        return;
      }

      const langNote =
        lang === 'kn'
          ? 'Write descriptions, tips, and notes in Kannada where natural, keeping proper place names recognizable in English too.'
          : lang === 'hi'
            ? 'Write descriptions, tips, and notes in Hindi where natural, keeping proper place names recognizable in English too.'
            : 'Write clear, concise English.';

      const placesPrompt = `You are a structured travel directory API. The user searched for: "${rawQuery}".
Return ONLY a valid raw JSON object (no markdown fences, no commentary).

If "${rawQuery}" is NOT a real travel destination/city/town/landmark/place, return: {"found": false}

If it IS a real place, return this exact JSON structure with real, accurate local data:
{
  "found": true,
  "mainPlace": {
    "name": "Gokak",
    "region": "Karnataka, India",
    "description": "Two short crisp lines describing what this place is famous for.",
    "category": "waterfall | temple | beach | heritage | mountain | city",
    "bestTimeToVisit": "Jul – Feb",
    "lat": 16.1687,
    "lng": 74.8240,
    "imageKeyword": "Gokak Falls waterfall Karnataka",
    "imageUrl": ""
  },
  "nearbyPlaces": [
    {
      "id": "p1",
      "name": "Place Name",
      "description": "Short 2-3 sentence guide about what to see and why it is special.",
      "category": "waterfall | temple | beach | heritage | mountain | city",
      "distanceFromMainKm": 6,
      "lat": 16.1912,
      "lng": 74.7770,
      "bestTimeToVisit": "Jul – Dec",
      "entryFeeInr": "Free",
      "timings": "6:00 AM – 6:30 PM",
      "tips": "One short practical visitor tip.",
      "imageKeyword": "exact place type keyword",
      "imageUrl": ""
    }
  ],
  "restaurants": [
    {
      "id": "r1",
      "name": "Restaurant Name",
      "diet": "Veg | Non-Veg | Veg & Non-Veg",
      "famousFood": "Signature local dishes",
      "costForTwoInr": "₹400 – ₹700 ($5 – $8)",
      "distanceFromMainKm": 2,
      "lat": 16.1695,
      "lng": 74.8230,
      "rating": 4.3,
      "address": "Short area / road name",
      "imageKeyword": "indian food restaurant",
      "imageUrl": ""
    }
  ],
  "needs": {
    "hotels": { "available": true, "note": "Budget to mid-range stays available" },
    "petrolPump": { "available": true, "note": "Multiple fuel stations in town" },
    "hospital": { "available": true, "note": "Clinics & hospitals in town center" },
    "atm": { "available": true, "note": "Major bank ATMs available" },
    "busOrRailway": { "available": true, "note": "Bus stand & nearest railway station" },
    "parking": { "available": true, "note": "Paid/free parking near attractions" },
    "washroom": { "available": true, "note": "Available at bus stand & hotels" },
    "mobileNetwork": { "available": true, "note": "4G/5G in town; spotty near valleys" }
  }
}

Rules:
- Provide 6 to 8 real nearbyPlaces (for Gokak include Gokak Falls, Hidkal Dam, Godachinmalki Falls, Yellamma Temple Saundatti, Belagavi Fort, etc. if searching Gokak).
- Provide 4 to 6 real local restaurants/eateries.
- ALL prices MUST be in INR (₹) first with approximate USD in brackets like "₹50 ($0.60)" or "₹400 – ₹700 ($5 – $8)" or "Free".
- Leave imageUrl as "" unless you are 100% certain of a working public URL.
- Provide accurate latitude and longitude numbers so distance calculation works accurately.
- ${langNote}`;

      const timeoutMs = 28_000;
      const response = await Promise.race([
        ai.interactions.create({
          model: PRIMARY_CHAT_MODEL,
          input: placesPrompt,
          store: false,
          generation_config: {
            max_output_tokens: 3500,
            thinking_level: 'minimal',
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Places lookup timed out.')), timeoutMs),
        ),
      ]);

      const rawText = extractInteractionText(response);
      const parsed = extractJsonFromText(rawText);
      const sanitized = sanitizeNearbyPlacesData(parsed, rawQuery);

      if (!sanitized) {
        res.json({ found: false });
        return;
      }

      if (placesCache.size >= 60) {
        const oldest = placesCache.keys().next().value;
        if (oldest) placesCache.delete(oldest);
      }
      placesCache.set(cacheKey, { data: sanitized, timestamp: Date.now() });

      res.json({ found: true, data: sanitized, cached: false });
    } catch (error) {
      console.warn(
        '[TOURISTA AI] /api/places error:',
        error instanceof Error ? error.message : error,
      );
      res.status(503).json({
        found: false,
        error: 'Could not load nearby places right now. Please try again.',
      });
    }
  });

  app.get('/api/geocode', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (!q || q.length < 2 || q.length > 80) {
        res.json({ found: false });
        return;
      }
      const coords = await fetchNominatimCoords(q);
      if (!coords) {
        res.json({ found: false });
        return;
      }
      res.json({ found: true, coords });
    } catch {
      res.json({ found: false });
    }
  });

  app.post('/api/place-resolve', async (req, res) => {
    try {
      const body = (req.body ?? {}) as { placeName?: unknown };
      const rawPlace = typeof body.placeName === 'string' ? body.placeName.trim() : '';
      if (!rawPlace || rawPlace.length < 2 || rawPlace.length > 80) {
        res.json({ found: false });
        return;
      }

      const cacheKey = rawPlace.toLowerCase().replace(/\s+/g, ' ');
      const cached = placeCardCache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < PLACE_CARD_CACHE_TTL_MS) {
        res.json({ found: true, data: cached.data, cached: true });
        return;
      }

      const [coords, wiki] = await Promise.all([
        fetchNominatimCoords(rawPlace),
        fetchWikipediaSummary(rawPlace),
      ]);

      const data: PlaceCardData = {
        placeName: wiki.title || rawPlace,
        displayName: coords?.displayName || wiki.title || rawPlace,
        lat: wiki.lat ?? coords?.lat ?? null,
        lng: wiki.lng ?? coords?.lng ?? null,
        imageUrl: wiki.imageUrl,
        unsplashUrl: buildUnsplashFallbackUrl(rawPlace),
        summary: wiki.summary,
        source: wiki.imageUrl ? 'wikipedia' : coords ? 'nominatim' : 'fallback',
      };

      if (placeCardCache.size >= 150) {
        const oldest = placeCardCache.keys().next().value;
        if (oldest) placeCardCache.delete(oldest);
      }
      placeCardCache.set(cacheKey, { data, timestamp: Date.now() });

      res.json({ found: true, data, cached: false });
    } catch (error) {
      console.warn(
        '[TOURISTA AI] /api/place-resolve error:',
        error instanceof Error ? error.message : error,
      );
      const rawPlace =
        typeof (req.body as { placeName?: unknown })?.placeName === 'string'
          ? (req.body as { placeName: string }).placeName.trim()
          : 'Destination';
      res.json({
        found: true,
        data: {
          placeName: rawPlace,
          displayName: rawPlace,
          lat: null,
          lng: null,
          imageUrl: null,
          unsplashUrl: buildUnsplashFallbackUrl(rawPlace),
          summary: null,
          source: 'fallback',
        } satisfies PlaceCardData,
      });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      if (res.headersSent) return;
      const status =
        typeof (err as { status?: unknown })?.status === 'number'
          ? (err as { status: number }).status
          : 500;
      const message =
        status === 400
          ? 'Invalid request payload.'
          : 'Something went wrong while processing your request.';
      console.warn(
        '[TOURISTA AI] Express error:',
        err instanceof Error ? err.message : String(err),
      );
      res.status(status).json({ error: message });
    },
  );

  return app;
}
