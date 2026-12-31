import type { DayWeather } from '../types/index.js';
import {
  buildTripDateList,
  buildWeatherAlert,
  classifyWeatherCode,
  getSeasonalWeatherEstimate,
} from '../utils/weather.js';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const WEATHER_CACHE_TTL_MS = 30 * 60 * 1000;
const WEATHER_TIMEOUT_MS = 4000;

declare global {
  var __touristaWeatherCache: Map<string, CacheEntry<DayWeather[]>> | undefined;
}

const weatherCache =
  globalThis.__touristaWeatherCache ?? new Map<string, CacheEntry<DayWeather[]>>();
globalThis.__touristaWeatherCache = weatherCache;

async function fetchJsonWithTimeout(url: string, timeoutMs = WEATHER_TIMEOUT_MS): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'TouristaAI/1.0' },
    });
    if (!res.ok) {
      throw new Error(`Weather API responded with status ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function geocodeDestination(destination: string): Promise<{ lat: number; lon: number; name: string } | null> {
  const clean = destination.trim().split(',')[0]?.trim() || destination.trim();
  if (!clean) return null;
  const normalized =
    clean.toLowerCase() === 'mysore'
      ? 'Mysuru'
      : clean.toLowerCase() === 'bangalore'
        ? 'Bengaluru'
        : clean.toLowerCase() === 'coorg'
          ? 'Madikeri'
          : clean;

  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(normalized)}&count=1&language=en&format=json`;
  const data = (await fetchJsonWithTimeout(url)) as {
    results?: { latitude?: number; longitude?: number; name?: string }[];
  };
  const first = data?.results?.[0];
  if (typeof first?.latitude === 'number' && typeof first?.longitude === 'number') {
    return { lat: first.latitude, lon: first.longitude, name: first.name || clean };
  }
  return null;
}

export async function fetchWeatherForecastForTrip(options: {
  destination: string;
  startDate?: string;
  endDate?: string;
  days?: number;
}): Promise<{
  destination: string;
  source: 'open-meteo' | 'seasonal-estimate';
  sourceLabel: string;
  days: DayWeather[];
}> {
  const cleanDest = options.destination.trim() || 'Mysore';
  const dates = buildTripDateList(options.startDate, options.endDate, options.days ?? 3);
  const cacheKey = `${cleanDest.toLowerCase()}|${dates[0]}|${dates[dates.length - 1]}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    const src = cached.value[0]?.source ?? 'seasonal-estimate';
    return {
      destination: cleanDest,
      source: src,
      sourceLabel: src === 'open-meteo' ? 'Live forecast (Open-Meteo)' : 'Seasonal estimate',
      days: cached.value,
    };
  }

  // Open-Meteo covers roughly the next 15 days; dates far outside fall back to seasonal estimate
  const todayMs = new Date().setUTCHours(0, 0, 0, 0);
  const startMs = new Date(`${dates[0]}T00:00:00Z`).getTime();
  const endMs = new Date(`${dates[dates.length - 1]}T00:00:00Z`).getTime();
  const daysOut = Math.round((endMs - todayMs) / (24 * 60 * 60 * 1000));
  const daysBehind = Math.round((todayMs - startMs) / (24 * 60 * 60 * 1000));
  const withinForecastWindow = daysOut <= 14 && daysBehind <= 1;

  if (withinForecastWindow) {
    try {
      const coords = await geocodeDestination(cleanDest);
      if (coords) {
        const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(String(coords.lat))}&longitude=${encodeURIComponent(String(coords.lon))}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&start_date=${encodeURIComponent(dates[0])}&end_date=${encodeURIComponent(dates[dates.length - 1])}`;
        const raw = (await fetchJsonWithTimeout(forecastUrl)) as {
          daily?: {
            time?: string[];
            weather_code?: number[];
            temperature_2m_max?: number[];
            temperature_2m_min?: number[];
            precipitation_probability_max?: number[];
          };
        };

        const times = raw?.daily?.time;
        if (Array.isArray(times) && times.length > 0) {
          const parsedDays: DayWeather[] = dates.map((dateStr, idx) => {
            const apiIdx = times.indexOf(dateStr);
            if (apiIdx === -1) {
              return getSeasonalWeatherEstimate(cleanDest, dateStr, idx + 1);
            }
            const code = Number(raw.daily?.weather_code?.[apiIdx] ?? 1);
            const tempMaxC = Math.round(Number(raw.daily?.temperature_2m_max?.[apiIdx] ?? 29));
            const tempMinC = Math.round(Number(raw.daily?.temperature_2m_min?.[apiIdx] ?? 20));
            const rainChance = Math.max(
              0,
              Math.min(100, Math.round(Number(raw.daily?.precipitation_probability_max?.[apiIdx] ?? 15))),
            );
            const classified = classifyWeatherCode(code);
            const alert = buildWeatherAlert(idx + 1, rainChance, tempMaxC);
            const weatherKind: DayWeather['weatherKind'] =
              alert?.type === 'extreme-heat' && classified.weatherKind === 'sunny'
                ? 'hot'
                : classified.weatherKind;

            return {
              date: dateStr,
              dayNumber: idx + 1,
              tempMaxC,
              tempMinC,
              rainChance,
              condition: classified.condition,
              weatherKind,
              source: 'open-meteo',
              sourceLabel: 'Live forecast',
              alert,
            };
          });

          weatherCache.set(cacheKey, { value: parsedDays, expiresAt: Date.now() + WEATHER_CACHE_TTL_MS });
          return {
            destination: cleanDest,
            source: 'open-meteo',
            sourceLabel: 'Live forecast (Open-Meteo)',
            days: parsedDays,
          };
        }
      }
    } catch {
      // Gracefully fall back to seasonal estimate
    }
  }

  const estimateDays = dates.map((dateStr, idx) =>
    getSeasonalWeatherEstimate(cleanDest, dateStr, idx + 1),
  );
  weatherCache.set(cacheKey, { value: estimateDays, expiresAt: Date.now() + WEATHER_CACHE_TTL_MS });
  return {
    destination: cleanDest,
    source: 'seasonal-estimate',
    sourceLabel: 'Seasonal estimate (outside live 14-day window or API unavailable)',
    days: estimateDays,
  };
}
