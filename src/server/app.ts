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
  shouldFetchPlaceOrTripContext,
} from '../utils/chatStream.js';
import {
  NearbyPlacesResult,
  extractJsonFromText,
  sanitizeNearbyPlacesData,
} from '../utils/nearbyPlaces.js';
import {
  GeoCoordinates,
  PlaceCardData,
  parsePlaceDetectionJson,
  shouldSkipPlaceDetection,
} from '../utils/placeCard.js';
import { resolveDirectPlaceImageUrl } from '../utils/placeImages.js';
import {
  extractCityKey,
  formatHiddenGemsRagContext,
  isHiddenGemsQuery,
} from '../utils/hiddenGems.js';
import {
  clampConfidence,
  shouldAskForClearerPhoto,
  validatePhotoBase64Input,
} from '../utils/photoToPlace.js';
import { buildWeatherAlert } from '../utils/weather.js';
import type { ItineraryActivity, ItineraryDay, PhotoIdentificationResult } from '../types/index.js';
import { createDbRouter } from './dbRoutes.js';
import {
  findPlaceByNameInMongoOrPinecone,
  listHiddenGemsFromMongo,
  listIndoorAlternativesFromMongo,
  searchPlacesWithPineconeOrFallback,
} from './pinecone.js';
import { formatPlacesRagContext } from './pineconeHelpers.js';
import {
  resolvePlaceImageUrl,
  resolvePlaceWikipediaSummary,
} from './placeImages.js';
import { fetchWeatherForecastForTrip } from './weather.js';

const MODEL_CANDIDATES = [PRIMARY_CHAT_MODEL, FALLBACK_CHAT_MODEL];

const MAX_CACHE_ENTRIES = 120;
const CACHE_TTL_MS = 30 * 60 * 1000;
const CONTEXT_SEARCH_TIMEOUT_MS = 3000;
const chatCache = new Map<string, { reply: string; placeName: string | null; timestamp: number }>();
const placesCache = new Map<string, { data: NearbyPlacesResult; timestamp: number }>();
const PLACES_CACHE_TTL_MS = 30 * 60 * 1000;
const geocodeCache = new Map<string, { coords: GeoCoordinates | null; timestamp: number }>();
const placeCardCache = new Map<string, { data: PlaceCardData; timestamp: number }>();
const PLACE_CARD_CACHE_TTL_MS = 60 * 60 * 1000;

const BASE_SYSTEM_INSTRUCTION = [
  'You are TOURISTA AI, a friendly, concise personal AI travel companion.',
  'Start immediately with a crisp answer (2 short sentences or 3-6 tight bullet points).',
  'Organize itineraries, must-visit sights, and rough cost ranges cleanly with bold titles and short bullets.',
  'Whenever you mention budgets, prices, or cost ranges, ALWAYS show Indian Rupees (INR, ₹) first followed by approximate USD ($) in brackets — for example: ₹3,500 - ₹7,500 ($40 - $90).',
  'Avoid filler introductions or repetitive disclaimers so replies appear quickly and stay easy to scan on mobile screens.',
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
  city?: string,
): Promise<{
  imageUrl: string | null;
  summary: string | null;
  title?: string;
  lat?: number | null;
  lng?: number | null;
}> {
  return resolvePlaceWikipediaSummary(placeName, city);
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
    ? ' Keep the response concise and easy to scan (around 100-160 words unless an itinerary was requested).'
    : ' Keep the response focused and well-structured without unnecessary filler.';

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
  // Larger payload limit strictly for compressed Photo-to-Place uploads
  app.use('/api/photo-to-place', express.json({ limit: '4mb' }));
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

      const wantsHiddenGems = isHiddenGemsQuery(rawMessage);
      const needsPlaceContext = shouldFetchPlaceOrTripContext(rawMessage) || wantsHiddenGems;
      writeEvent({
        type: 'status',
        text: wantsHiddenGems
          ? 'Searching hidden gems...'
          : needsPlaceContext
            ? 'Searching places...'
            : 'Writing your itinerary...',
      });

      let detectedPlaceName: string | null = null;
      const placeDetectPromise = needsPlaceContext
        ? detectPlaceName(ai, rawMessage)
            .then((name) => {
              detectedPlaceName = name;
              if (name && !clientAborted && isClientConnected(res)) {
                writeEvent({ type: 'place', placeName: name });
              }
              return name;
            })
            .catch(() => null)
        : Promise.resolve(null);

      let ragContext = '';
      if (needsPlaceContext) {
        const cityKey = extractCityKey(rawMessage) || undefined;
        const [ragResult, hiddenGems] = await Promise.all([
          Promise.race([
            searchPlacesWithPineconeOrFallback(rawMessage, 5).catch(() => ({
              source: 'none' as const,
              places: [],
            })),
            new Promise<{ source: 'none'; places: [] }>((resolve) =>
              setTimeout(() => resolve({ source: 'none', places: [] }), CONTEXT_SEARCH_TIMEOUT_MS),
            ),
          ]),
          wantsHiddenGems
            ? Promise.race([
                listHiddenGemsFromMongo({ city: cityKey, maxDistanceKm: 10 }).catch(() => []),
                new Promise<[]>((resolve) =>
                  setTimeout(() => resolve([]), CONTEXT_SEARCH_TIMEOUT_MS),
                ),
              ])
            : Promise.resolve([]),
        ]);
        const contextParts: string[] = [];
        if (ragResult.source !== 'none' && ragResult.places.length > 0) {
          contextParts.push(formatPlacesRagContext(ragResult.places, ragResult.source));
        }
        if (hiddenGems.length > 0) {
          contextParts.push(formatHiddenGemsRagContext(hiddenGems));
        }
        ragContext = contextParts.join('\n\n');
        writeEvent({ type: 'status', text: 'Writing your itinerary...' });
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
              max_output_tokens: isSimple ? 450 : 880,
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
              new Promise<null>((resolve) => setTimeout(() => resolve(null), 350)),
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
      const [response, dbSearch] = await Promise.all([
        Promise.race([
          ai.interactions.create({
            model: PRIMARY_CHAT_MODEL,
            input: placesPrompt,
            store: false,
            generation_config: {
              max_output_tokens: 2800,
              thinking_level: 'minimal',
            },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Places lookup timed out.')), timeoutMs),
          ),
        ]),
        Promise.race([
          searchPlacesWithPineconeOrFallback(rawQuery, 8).catch(() => ({
            source: 'none' as const,
            places: [],
          })),
          new Promise<{ source: 'none'; places: [] }>((resolve) =>
            setTimeout(() => resolve({ source: 'none', places: [] }), CONTEXT_SEARCH_TIMEOUT_MS),
          ),
        ]),
      ]);

      const rawText = extractInteractionText(response);
      const parsed = extractJsonFromText(rawText);
      const sanitized = sanitizeNearbyPlacesData(parsed, rawQuery);

      if (!sanitized) {
        res.json({ found: false });
        return;
      }

      const storedImagesByName = new Map<string, string>();
      for (const dbPlace of dbSearch.places) {
        if (dbPlace.imageUrl) {
          storedImagesByName.set(dbPlace.name.trim().toLowerCase(), dbPlace.imageUrl);
        }
      }

      const cityContext = sanitized.mainPlace.name || rawQuery;
      const directMainImage =
        resolveDirectPlaceImageUrl(
          sanitized.mainPlace.name,
          storedImagesByName.get(sanitized.mainPlace.name.trim().toLowerCase()) ||
            sanitized.mainPlace.imageUrl,
          sanitized.mainPlace.region,
        ) || '';

      // Resolve hero photo with strict 1.2s cap only if missing locally; never block response for card images
      const mainImageUrl = directMainImage
        ? directMainImage
        : (await Promise.race([
            resolvePlaceImageUrl(
              sanitized.mainPlace.name,
              sanitized.mainPlace.region,
              sanitized.mainPlace.imageUrl,
            ).catch(() => null),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 1200)),
          ])) ?? '';

      const enriched: NearbyPlacesResult = {
        ...sanitized,
        mainPlace: {
          ...sanitized.mainPlace,
          imageUrl: mainImageUrl,
        },
        nearbyPlaces: sanitized.nearbyPlaces.map((p) => ({
          ...p,
          imageUrl:
            resolveDirectPlaceImageUrl(
              p.name,
              storedImagesByName.get(p.name.trim().toLowerCase()) || p.imageUrl,
              cityContext,
            ) ?? '',
        })),
        restaurants: sanitized.restaurants.map((r) => ({
          ...r,
          imageUrl:
            resolveDirectPlaceImageUrl(
              r.name,
              storedImagesByName.get(r.name.trim().toLowerCase()) || r.imageUrl,
              cityContext,
            ) ?? '',
        })),
      };

      if (placesCache.size >= 60) {
        const oldest = placesCache.keys().next().value;
        if (oldest) placesCache.delete(oldest);
      }
      placesCache.set(cacheKey, { data: enriched, timestamp: Date.now() });

      res.json({ found: true, data: enriched, cached: false });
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
          summary: null,
          source: 'fallback',
        } satisfies PlaceCardData,
      });
    }
  });

  // Feature 1: Photo-to-Place via Gemini Vision on Express backend
  app.post('/api/photo-to-place', async (req, res) => {
    try {
      const body = (req.body ?? {}) as { imageBase64?: unknown; mimeType?: unknown; selectedPlace?: unknown; selectedCity?: unknown };
      const selectedPlace = typeof body.selectedPlace === 'string' ? body.selectedPlace.trim() : '';
      const selectedCity = typeof body.selectedCity === 'string' ? body.selectedCity.trim() : '';

      // Allow user to click one of the top 3 matches without re-uploading to Vision
      if (selectedPlace && !body.imageBase64) {
        const dbMatch = await findPlaceByNameInMongoOrPinecone(selectedPlace, selectedCity);
        const cityContext = dbMatch?.city || selectedCity || selectedPlace;
        const hiddenGems = await listHiddenGemsFromMongo({ city: extractCityKey(cityContext) || undefined, maxDistanceKm: 10 });
        const result: PhotoIdentificationResult = {
          placeName: dbMatch?.name || selectedPlace,
          city: dbMatch?.city || selectedCity || 'India',
          state: dbMatch?.location || dbMatch?.city || '',
          confidence: 100,
          category: dbMatch?.type || 'Landmark',
          shortHistory: dbMatch?.description || `Explore ${selectedPlace}.`,
          bestTimeToVisit: dbMatch?.bestTimeToVisit || dbMatch?.bestTime || 'October to March',
          entryFee: dbMatch?.budget || 'Varies',
          timings: 'Check local opening hours',
          tips: dbMatch?.localTip || 'Arrive early for calmer crowds and soft lighting.',
          sourceLabel: dbMatch ? 'Source: Tourista Database' : 'AI identified',
          matchedFromDb: Boolean(dbMatch),
          imageUrl: resolveDirectPlaceImageUrl(dbMatch?.name || selectedPlace, dbMatch?.imageUrl, cityContext) ?? undefined,
          needsClearerPhoto: false,
          possibleMatches: [],
          nearbyPlaces: hiddenGems.slice(0, 4).map((g) => ({
            name: g.name,
            category: g.type,
            distanceKm: g.distanceKm ?? null,
            crowdLevel: g.crowdLevel,
            imageUrl: g.imageUrl,
          })),
          nearbyFood: [],
          nearbyHotels: [],
          hiddenGems: hiddenGems.slice(0, 3).map((g) => ({
            name: g.name,
            distanceKm: g.distanceKm,
            crowdLevel: g.crowdLevel,
            localTip: g.localTip,
            bestTimeToVisit: g.bestTimeToVisit || g.bestTime,
            imageUrl: g.imageUrl,
          })),
        };
        res.json({ ok: true, result });
        return;
      }

      const validation = validatePhotoBase64Input(body.mimeType, body.imageBase64);
      if (!validation.ok) {
        res.status(400).json({ error: validation.error });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Photo identification is temporarily unavailable because GEMINI_API_KEY is not configured on the server.',
        });
        return;
      }

      const prompt = [
        'Identify the tourist place, monument, temple, palace, beach, waterfall, or landmark in this photo.',
        'Be honest about confidence (0 to 100). If the photo is blurry, generic, or you are unsure, set confidence below 50 and return up to 3 possibleMatches.',
        'Give entryFee in INR (₹) first if in India.',
      ].join(' ');

      const interaction = await Promise.race([
        ai.interactions.create({
          model: PRIMARY_CHAT_MODEL,
          input: [
            {
              type: 'image',
              mime_type: validation.mimeType,
              data: validation.base64Data,
            },
            { type: 'text', text: prompt },
          ],
          store: false,
          generation_config: {
            max_output_tokens: 1100,
            thinking_level: 'minimal',
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                placeName: { type: 'string' },
                city: { type: 'string' },
                state: { type: 'string' },
                confidence: { type: 'number' },
                category: { type: 'string' },
                shortHistory: { type: 'string' },
                bestTimeToVisit: { type: 'string' },
                entryFee: { type: 'string' },
                timings: { type: 'string' },
                tips: { type: 'string' },
                possibleMatches: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      placeName: { type: 'string' },
                      city: { type: 'string' },
                      reason: { type: 'string' },
                      confidence: { type: 'number' },
                    },
                    required: ['placeName', 'city', 'reason', 'confidence'],
                  },
                },
              },
              required: [
                'placeName',
                'city',
                'state',
                'confidence',
                'category',
                'shortHistory',
                'bestTimeToVisit',
                'entryFee',
                'timings',
                'tips',
              ],
            },
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Photo identification timed out. Please try again.')), 22_000),
        ),
      ]);

      const rawText = extractInteractionText(interaction);
      const parsed = (extractJsonFromText(rawText) ?? {}) as Record<string, unknown>;
      const aiPlaceName = typeof parsed.placeName === 'string' ? parsed.placeName.trim() : 'Unknown';
      const aiCity = typeof parsed.city === 'string' ? parsed.city.trim() : '';
      const aiState = typeof parsed.state === 'string' ? parsed.state.trim() : '';
      const confidence = clampConfidence(parsed.confidence);
      const needsClearerPhoto = shouldAskForClearerPhoto(aiPlaceName, confidence);

      const rawMatches = Array.isArray(parsed.possibleMatches) ? parsed.possibleMatches : [];
      const possibleMatches = rawMatches.slice(0, 3).map((m) => {
        const obj = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>;
        return {
          placeName: typeof obj.placeName === 'string' ? obj.placeName.trim() : 'Landmark',
          city: typeof obj.city === 'string' ? obj.city.trim() : '',
          reason: typeof obj.reason === 'string' ? obj.reason.trim() : 'Similar architectural features',
          confidence: clampConfidence(obj.confidence),
        };
      });

      const cityKey = extractCityKey(`${aiPlaceName} ${aiCity} ${aiState}`) || undefined;
      const [dbMatch, nearbyDb, hiddenGems] = await Promise.all([
        needsClearerPhoto
          ? Promise.resolve(null)
          : findPlaceByNameInMongoOrPinecone(aiPlaceName, aiCity),
        cityKey
          ? searchPlacesWithPineconeOrFallback(aiCity || aiPlaceName, 6).catch(() => ({
              source: 'none' as const,
              places: [],
            }))
          : Promise.resolve({ source: 'none' as const, places: [] }),
        listHiddenGemsFromMongo({ city: cityKey, maxDistanceKm: 10 }).catch(() => []),
      ]);

      const resolvedName = dbMatch?.name || aiPlaceName;
      const resolvedCity = dbMatch?.city || aiCity || 'Unknown';
      const cachedPlaces = placesCache.get(resolvedCity.toLowerCase())?.data;
      const nearbyFood = (cachedPlaces?.restaurants || []).slice(0, 3).map((r) => ({
        name: r.name,
        famousFood: r.famousFood,
        costForTwoInr: r.costForTwoInr,
        diet: r.diet,
      }));
      const nearbyHotels = cachedPlaces?.needs?.hotels?.available
        ? [{ name: `Stays near ${resolvedName}`, note: cachedPlaces.needs.hotels.note }]
        : resolvedCity && resolvedCity !== 'Unknown'
          ? [{ name: `Budget & boutique stays in ${resolvedCity}`, note: 'Check central areas for easy transit.' }]
          : [];

      const nearbyPlaces = (nearbyDb.places || [])
        .filter((p) => p.name.toLowerCase() !== resolvedName.toLowerCase())
        .slice(0, 4)
        .map((p) => ({
          name: p.name,
          category: p.type,
          distanceKm: p.distanceKm ?? null,
          crowdLevel: p.crowdLevel,
          imageUrl: resolveDirectPlaceImageUrl(p.name, p.imageUrl, p.city) ?? undefined,
        }));

      const result: PhotoIdentificationResult = {
        placeName: resolvedName,
        city: resolvedCity,
        state: aiState || dbMatch?.location || '',
        confidence,
        category: dbMatch?.type || (typeof parsed.category === 'string' ? parsed.category.trim() : 'Landmark'),
        shortHistory:
          dbMatch?.description ||
          (typeof parsed.shortHistory === 'string' ? parsed.shortHistory.trim() : ''),
        bestTimeToVisit:
          dbMatch?.bestTimeToVisit ||
          dbMatch?.bestTime ||
          (typeof parsed.bestTimeToVisit === 'string' ? parsed.bestTimeToVisit.trim() : 'October to March'),
        entryFee:
          dbMatch?.budget ||
          (typeof parsed.entryFee === 'string' ? parsed.entryFee.trim() : 'Check at entry'),
        timings: typeof parsed.timings === 'string' ? parsed.timings.trim() : '9:00 AM - 6:00 PM',
        tips:
          dbMatch?.localTip ||
          (typeof parsed.tips === 'string' ? parsed.tips.trim() : 'Visit early for softer light and fewer crowds.'),
        sourceLabel: dbMatch ? 'Source: Tourista Database' : 'AI identified',
        matchedFromDb: Boolean(dbMatch),
        imageUrl: dbMatch
          ? resolveDirectPlaceImageUrl(dbMatch.name, dbMatch.imageUrl, dbMatch.city) ?? undefined
          : undefined,
        needsClearerPhoto,
        possibleMatches:
          needsClearerPhoto && possibleMatches.length > 0
            ? possibleMatches
            : needsClearerPhoto && aiPlaceName !== 'Unknown'
              ? [{ placeName: aiPlaceName, city: aiCity, reason: 'Best visual match (low confidence)', confidence }]
              : possibleMatches,
        nearbyPlaces,
        nearbyFood,
        nearbyHotels,
        hiddenGems: hiddenGems.slice(0, 3).map((g) => ({
          name: g.name,
          distanceKm: g.distanceKm,
          crowdLevel: g.crowdLevel,
          localTip: g.localTip,
          bestTimeToVisit: g.bestTimeToVisit || g.bestTime,
          imageUrl: g.imageUrl,
        })),
      };

      res.json({ ok: true, result });
    } catch (error) {
      console.warn('[TOURISTA AI] /api/photo-to-place error:', error instanceof Error ? error.message : error);
      res.status(503).json({
        error:
          error instanceof Error && error.message.includes('timed out')
            ? error.message
            : 'Could not identify this photo right now. Please try again with a clearer image.',
      });
    }
  });

  // Feature 3: Weather Forecast for Trip Planner & My Trips
  app.post('/api/weather', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        destination?: unknown;
        startDate?: unknown;
        endDate?: unknown;
        days?: unknown;
      };
      const destination = typeof body.destination === 'string' ? body.destination.trim() : '';
      if (!destination) {
        res.status(400).json({ error: 'Destination is required to fetch weather.' });
        return;
      }
      const forecast = await fetchWeatherForecastForTrip({
        destination,
        startDate: typeof body.startDate === 'string' ? body.startDate : undefined,
        endDate: typeof body.endDate === 'string' ? body.endDate : undefined,
        days: typeof body.days === 'number' && Number.isFinite(body.days) ? Math.min(10, Math.max(1, Math.round(body.days))) : 3,
      });
      res.json({ ok: true, ...forecast });
    } catch (err) {
      console.warn('[TOURISTA AI] /api/weather error:', err instanceof Error ? err.message : err);
      res.status(503).json({ error: 'Could not load weather forecast right now. Please try again.' });
    }
  });

  // Feature 3: Weather-Aware Day Replanning (swaps outdoor stops for indoor MongoDB alternatives)
  app.post('/api/weather/replan', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        destination?: unknown;
        day?: ItineraryDay;
        weather?: { rainChance?: number; tempMaxC?: number; condition?: string };
        currency?: unknown;
      };
      const destination = typeof body.destination === 'string' ? body.destination.trim() : '';
      const originalDay = body.day;
      if (!destination || !originalDay || !Array.isArray(originalDay.activities)) {
        res.status(400).json({ error: 'Destination and current day itinerary are required.' });
        return;
      }

      const rainChance = Number(body.weather?.rainChance ?? 70);
      const tempMaxC = Number(body.weather?.tempMaxC ?? 30);
      const condition = typeof body.weather?.condition === 'string' ? body.weather.condition : 'Rain expected';
      const currency = typeof body.currency === 'string' && /^[A-Z]{3}$/.test(body.currency) ? body.currency : 'INR';
      const alertInfo = buildWeatherAlert(originalDay.dayNumber, rainChance, tempMaxC);

      const indoorAlts = await listIndoorAlternativesFromMongo(destination);
      const ai = getGeminiClient();

      // Deterministic fallback replanner using real MongoDB indoor alternatives
      const buildDeterministicReplan = (): { replannedDay: ItineraryDay; summary: string; indoorSwaps: string[] } => {
        const swaps: string[] = [];
        let altIdx = 0;
        const nextActivities: ItineraryActivity[] = originalDay.activities.map((act) => {
          if (!act.isOutdoor) return act;
          const dbAlt = indoorAlts[altIdx % Math.max(1, indoorAlts.length)];
          altIdx += 1;
          const fallbackTitle = dbAlt
            ? `${dbAlt.name} (Indoor)`
            : `${destination} Heritage Museum / Covered Artisan Cafe`;
          swaps.push(`${act.title} → ${fallbackTitle}`);
          return {
            ...act,
            title: fallbackTitle,
            category: dbAlt?.type || 'Indoor Culture',
            isOutdoor: false,
            notes: dbAlt?.localTip || `Swapped due to ${condition.toLowerCase()}.`,
            source: dbAlt ? 'Tourista Database' : 'AI suggestion',
          };
        });
        return {
          replannedDay: {
            ...originalDay,
            theme: `${originalDay.theme} (Weather-Smart Indoor Plan)`,
            activities: nextActivities,
            estimatedDayCost: nextActivities.reduce((s, a) => s + a.estimatedCost, 0),
            weatherReplanned: true,
            replanNote: alertInfo?.message || `Updated for ${condition}`,
          },
          summary: swaps.length > 0
            ? `Replaced ${swaps.length} outdoor stop(s) with sheltered indoor options while keeping your ${currency} budget steady.`
            : 'This day is already well sheltered for the forecast.',
          indoorSwaps: swaps,
        };
      };

      if (!ai) {
        const fallback = buildDeterministicReplan();
        res.json({ ok: true, originalDay, ...fallback, source: 'mongodb' });
        return;
      }

      const indoorListText = indoorAlts
        .map((p) => `- ${p.name} (${p.type}, budget: ${p.budget}, tip: ${p.localTip || 'Indoor sheltered stop'})`)
        .join('\n');

      const prompt = [
        `You are replanning Day ${originalDay.dayNumber} of a trip to ${destination} because of weather: ${condition}, rain chance ${rainChance}%, max temp ${tempMaxC}°C.`,
        `Keep the total estimated cost close to ${currency} ${originalDay.estimatedDayCost}.`,
        'Replace outdoor activities with sheltered indoor alternatives (museums, palace interiors, cafes, shopping). Prefer these verified MongoDB indoor alternatives whenever relevant:',
        indoorListText || '- Local museum, covered heritage gallery, artisan cafe, indoor market',
        `Current Day JSON: ${JSON.stringify(originalDay)}`,
        'Return the full updated day schedule keeping indoor stops and food stops mostly intact.',
      ].join('\n');

      try {
        const interaction = await Promise.race([
          ai.interactions.create({
            model: PRIMARY_CHAT_MODEL,
            input: prompt,
            store: false,
            generation_config: {
              max_output_tokens: 1100,
              thinking_level: 'minimal',
            },
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  theme: { type: 'string' },
                  summary: { type: 'string' },
                  activities: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        timeSlot: { type: 'string' },
                        title: { type: 'string' },
                        category: { type: 'string' },
                        isOutdoor: { type: 'boolean' },
                        estimatedCost: { type: 'number' },
                        notes: { type: 'string' },
                      },
                      required: ['timeSlot', 'title', 'category', 'isOutdoor', 'estimatedCost'],
                    },
                  },
                },
                required: ['theme', 'summary', 'activities'],
              },
            },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Replan timed out')), 18_000),
          ),
        ]);

        const raw = extractInteractionText(interaction);
        const parsed = (extractJsonFromText(raw) ?? {}) as {
          theme?: string;
          summary?: string;
          activities?: ItineraryActivity[];
        };

        if (!Array.isArray(parsed.activities) || parsed.activities.length === 0) {
          const fallback = buildDeterministicReplan();
          res.json({ ok: true, originalDay, ...fallback, source: 'mongodb' });
          return;
        }

        const indoorNames = new Set(indoorAlts.map((p) => p.name.toLowerCase()));
        const cleanActivities: ItineraryActivity[] = parsed.activities.map((a, idx) => {
          const title = String(a.title || `Indoor stop ${idx + 1}`).trim();
          const matchedDb = Array.from(indoorNames).some((n) => title.toLowerCase().includes(n));
          return {
            timeSlot: String(a.timeSlot || `Stop ${idx + 1}`),
            title,
            category: String(a.category || 'Indoor'),
            isOutdoor: Boolean(a.isOutdoor),
            estimatedCost: Math.max(0, Math.round(Number(a.estimatedCost) || 0)),
            notes: typeof a.notes === 'string' ? a.notes : undefined,
            source: matchedDb ? 'Tourista Database' : 'AI suggestion',
          };
        });

        const indoorSwaps = cleanActivities
          .filter((a, idx) => originalDay.activities[idx] && originalDay.activities[idx].title !== a.title)
          .map((a, idx) => `${originalDay.activities[idx].title} → ${a.title}`);

        const replannedDay: ItineraryDay = {
          ...originalDay,
          theme: parsed.theme || `${originalDay.theme} (Indoor Plan)`,
          activities: cleanActivities,
          estimatedDayCost: cleanActivities.reduce((s, a) => s + a.estimatedCost, 0),
          weatherReplanned: true,
          replanNote: alertInfo?.message || `Updated for ${condition}`,
        };

        res.json({
          ok: true,
          originalDay,
          replannedDay,
          summary: parsed.summary || 'Updated outdoor stops with indoor alternatives keeping your budget similar.',
          indoorSwaps,
          source: indoorAlts.length > 0 ? 'mongodb+gemini' : 'gemini',
        });
      } catch {
        const fallback = buildDeterministicReplan();
        res.json({ ok: true, originalDay, ...fallback, source: 'mongodb' });
      }
    } catch (error) {
      console.warn('[TOURISTA AI] /api/weather/replan error:', error instanceof Error ? error.message : error);
      res.status(503).json({ error: 'Could not replan your day right now. Please try again.' });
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
