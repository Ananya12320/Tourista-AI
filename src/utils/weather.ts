import type { DayWeather, ItineraryActivity, ItineraryDay } from '../types/index.js';

export const RAIN_ALERT_THRESHOLD = 60;
export const HEAT_ALERT_TEMP_C = 36;

export function classifyWeatherCode(code: number): {
  condition: string;
  weatherKind: DayWeather['weatherKind'];
} {
  if (code === 0) return { condition: 'Clear sky', weatherKind: 'sunny' };
  if (code === 1 || code === 2) return { condition: 'Partly cloudy', weatherKind: 'partly-cloudy' };
  if (code === 3 || code === 45 || code === 48) return { condition: 'Cloudy', weatherKind: 'cloudy' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { condition: 'Rain expected', weatherKind: 'rain' };
  }
  if (code >= 95) return { condition: 'Thunderstorms', weatherKind: 'storm' };
  return { condition: 'Mild skies', weatherKind: 'partly-cloudy' };
}

export function buildWeatherAlert(
  dayNumber: number,
  rainChance: number,
  tempMaxC: number,
): DayWeather['alert'] {
  if (rainChance > RAIN_ALERT_THRESHOLD) {
    return {
      type: 'rain',
      message: `Rain expected on Day ${dayNumber} (${Math.round(rainChance)}% chance)`,
    };
  }
  if (tempMaxC >= HEAT_ALERT_TEMP_C) {
    return {
      type: 'extreme-heat',
      message: `High heat expected on Day ${dayNumber} (${Math.round(tempMaxC)}°C)`,
    };
  }
  return null;
}

export function getSeasonalWeatherEstimate(
  destination: string,
  dateStr: string,
  dayNumber: number,
): DayWeather {
  const parsed = new Date(dateStr);
  const month = Number.isNaN(parsed.getTime()) ? new Date().getMonth() + 1 : parsed.getMonth() + 1;
  const lower = destination.toLowerCase();

  const isCoastal =
    lower.includes('goa') || lower.includes('mumbai') || lower.includes('kochi') || lower.includes('amalfi');
  const isHill =
    lower.includes('coorg') || lower.includes('kodagu') || lower.includes('manali') || lower.includes('munnar');
  const isDesert = lower.includes('jaipur') || lower.includes('jodhpur') || lower.includes('rajasthan');

  let tempMaxC = 29;
  let tempMinC = 20;
  let rainChance = 20;

  if (month >= 6 && month <= 9) {
    // Monsoon season in India
    if (isCoastal) {
      tempMaxC = 29;
      tempMinC = 24;
      rainChance = 78;
    } else if (isHill) {
      tempMaxC = 22;
      tempMinC = 16;
      rainChance = 75;
    } else if (isDesert) {
      tempMaxC = 34;
      tempMinC = 25;
      rainChance = 40;
    } else {
      tempMaxC = 28;
      tempMinC = 21;
      rainChance = 68;
    }
  } else if (month >= 3 && month <= 5) {
    // Warm summer
    tempMaxC = isDesert ? 39 : isHill ? 26 : isCoastal ? 33 : 35;
    tempMinC = isHill ? 15 : 23;
    rainChance = isHill ? 35 : 15;
  } else {
    // Pleasant winter / post-monsoon
    tempMaxC = isHill ? 21 : isCoastal ? 31 : 28;
    tempMinC = isHill ? 11 : isDesert ? 13 : 17;
    rainChance = 12;
  }

  // Slight deterministic variance across days so multi-day views feel realistic
  const offset = (dayNumber - 1) % 3;
  tempMaxC = Math.round(tempMaxC + (offset === 1 ? 1 : offset === 2 ? -1 : 0));
  rainChance = Math.min(92, Math.max(5, rainChance + (offset === 1 ? 6 : offset === 2 ? -4 : 0)));

  const alert = buildWeatherAlert(dayNumber, rainChance, tempMaxC);
  const weatherKind: DayWeather['weatherKind'] =
    rainChance > 60
      ? 'rain'
      : tempMaxC >= HEAT_ALERT_TEMP_C
        ? 'hot'
        : rainChance >= 35
          ? 'cloudy'
          : 'sunny';

  const condition =
    weatherKind === 'rain'
      ? 'Seasonal showers'
      : weatherKind === 'hot'
        ? 'Very warm'
        : weatherKind === 'cloudy'
          ? 'Partly cloudy'
          : 'Pleasant & clear';

  return {
    date: dateStr,
    dayNumber,
    tempMaxC,
    tempMinC,
    rainChance,
    condition,
    weatherKind,
    source: 'seasonal-estimate',
    sourceLabel: 'Seasonal estimate',
    alert,
  };
}

export function isIsoDateString(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  return /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
}

export function buildTripDateList(startDate?: string, endDate?: string, fallbackDays = 3): string[] {
  const safeDays = Math.min(10, Math.max(1, fallbackDays));
  const start = isIsoDateString(startDate) ? new Date(`${startDate}T00:00:00Z`) : new Date();
  let count = safeDays;
  if (isIsoDateString(startDate) && isIsoDateString(endDate)) {
    const end = new Date(`${endDate}T00:00:00Z`);
    const diff = Math.floor((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;
    if (diff >= 1 && diff <= 10) {
      count = diff;
    }
  }

  const dates: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const d = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}

export function buildDefaultItinerary(
  destination: string,
  totalBudget: number,
  startDate?: string,
  endDate?: string,
): ItineraryDay[] {
  const dates = buildTripDateList(startDate, endDate, 3);
  const perDayBudget = Math.max(800, Math.round((totalBudget || 9000) / Math.max(1, dates.length)));
  const lower = destination.toLowerCase();

  const cityTemplates: Record<string, { theme: string; activities: ItineraryActivity[] }[]> = {
    mysore: [
      {
        theme: 'Royal Heritage & Palaces',
        activities: [
          { timeSlot: '09:30 AM', title: 'Mysore Palace Durbar Hall & Courtyard', category: 'Heritage', isOutdoor: false, estimatedCost: Math.round(perDayBudget * 0.25), source: 'Tourista Database' },
          { timeSlot: '01:00 PM', title: 'Local Mylari Dosa Lunch', category: 'Food', isOutdoor: false, estimatedCost: Math.round(perDayBudget * 0.25) },
          { timeSlot: '04:00 PM', title: 'Karanji Lake Walk & Aviary', category: 'Nature', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.2), source: 'Tourista Database' },
          { timeSlot: '06:30 PM', title: 'Devaraja Market Evening Walk', category: 'Shopping', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.3) },
        ],
      },
      {
        theme: 'Hills, Views & Gardens',
        activities: [
          { timeSlot: '08:30 AM', title: 'Chamundeshwari Temple & Viewpoint', category: 'Temple', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.2), source: 'Tourista Database' },
          { timeSlot: '01:00 PM', title: 'Mysuru Thali Lunch', category: 'Food', isOutdoor: false, estimatedCost: Math.round(perDayBudget * 0.25) },
          { timeSlot: '03:30 PM', title: 'Mysore Zoo Safari Walk', category: 'Wildlife', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.25), source: 'Tourista Database' },
          { timeSlot: '06:15 PM', title: 'Brindavan Gardens Musical Fountain', category: 'Garden', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.3), source: 'Tourista Database' },
        ],
      },
      {
        theme: 'Cathedrals & Quiet Gems',
        activities: [
          { timeSlot: '09:30 AM', title: "St. Philomena's Cathedral Visit", category: 'Heritage', isOutdoor: false, estimatedCost: Math.round(perDayBudget * 0.1), source: 'Tourista Database' },
          { timeSlot: '11:30 AM', title: 'Kukkarahalli Lake Morning Loop', category: 'Nature', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.1), source: 'Tourista Database' },
          { timeSlot: '02:00 PM', title: 'Jaganmohan Palace Art Gallery', category: 'Museum', isOutdoor: false, estimatedCost: Math.round(perDayBudget * 0.3), source: 'Tourista Database' },
          { timeSlot: '05:00 PM', title: 'Silk Saree & Sandalwood Shopping', category: 'Shopping', isOutdoor: false, estimatedCost: Math.round(perDayBudget * 0.5) },
        ],
      },
    ],
    goa: [
      {
        theme: 'Beaches & Latin Quarter',
        activities: [
          { timeSlot: '09:30 AM', title: 'Palolem Beach Morning Swim & Walk', category: 'Beach', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.2), source: 'Tourista Database' },
          { timeSlot: '01:00 PM', title: 'Goan Seafood Thali Lunch', category: 'Food', isOutdoor: false, estimatedCost: Math.round(perDayBudget * 0.3) },
          { timeSlot: '04:00 PM', title: 'Fontainhas Latin Quarter Stroll', category: 'Heritage', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.15), source: 'Tourista Database' },
          { timeSlot: '06:00 PM', title: 'Mandovi Sunset River Cruise', category: 'Scenic', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.35) },
        ],
      },
      {
        theme: 'Forts & Old Goa Heritage',
        activities: [
          { timeSlot: '09:00 AM', title: 'Reis Magos Fort Ramparts', category: 'Fort', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.2), source: 'Tourista Database' },
          { timeSlot: '12:30 PM', title: 'Basilica of Bom Jesus & Se Cathedral', category: 'Heritage', isOutdoor: false, estimatedCost: Math.round(perDayBudget * 0.15), source: 'Tourista Database' },
          { timeSlot: '03:00 PM', title: 'Goa State Museum Galleries', category: 'Museum', isOutdoor: false, estimatedCost: Math.round(perDayBudget * 0.25), source: 'Tourista Database' },
          { timeSlot: '06:00 PM', title: 'Panaji Market & Bakery Cafe', category: 'Cafe', isOutdoor: false, estimatedCost: Math.round(perDayBudget * 0.4) },
        ],
      },
      {
        theme: 'Mangroves & Coastal Calm',
        activities: [
          { timeSlot: '07:30 AM', title: 'Salim Ali Bird Sanctuary Boat Trail', category: 'Nature', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.3), source: 'Tourista Database' },
          { timeSlot: '01:00 PM', title: 'Konkani Cafe Lunch', category: 'Food', isOutdoor: false, estimatedCost: Math.round(perDayBudget * 0.25) },
          { timeSlot: '04:00 PM', title: 'Chapora Fort Overlook', category: 'Fort', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.15), source: 'Tourista Database' },
          { timeSlot: '06:30 PM', title: 'Beach Shack Sunset Dinner', category: 'Food', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.3) },
        ],
      },
    ],
    bengaluru: [
      {
        theme: 'Palaces & Botanical Gardens',
        activities: [
          { timeSlot: '09:00 AM', title: 'Lalbagh Botanical Garden Glasshouse Walk', category: 'Garden', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.15), source: 'Tourista Database' },
          { timeSlot: '12:30 PM', title: 'South Indian Filter Coffee & Tiffin Lunch', category: 'Food', isOutdoor: false, estimatedCost: Math.round(perDayBudget * 0.25) },
          { timeSlot: '03:00 PM', title: 'Bangalore Palace Interior Tour', category: 'Palace', isOutdoor: false, estimatedCost: Math.round(perDayBudget * 0.35), source: 'Tourista Database' },
          { timeSlot: '05:30 PM', title: 'Sankey Tank Sunset Promenade', category: 'Lake', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.25), source: 'Tourista Database' },
        ],
      },
      {
        theme: 'Heritage & Science Museums',
        activities: [
          { timeSlot: '09:30 AM', title: 'Bugle Rock Park Morning Walk', category: 'Park', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.1), source: 'Tourista Database' },
          { timeSlot: '11:30 AM', title: "Tipu Sultan's Summer Palace", category: 'Heritage', isOutdoor: false, estimatedCost: Math.round(perDayBudget * 0.2), source: 'Tourista Database' },
          { timeSlot: '02:30 PM', title: 'Visvesvaraya Industrial Museum', category: 'Museum', isOutdoor: false, estimatedCost: Math.round(perDayBudget * 0.25), source: 'Tourista Database' },
          { timeSlot: '06:00 PM', title: 'Vidhana Soudha Lights & Church Street Cafes', category: 'Cafe', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.45), source: 'Tourista Database' },
        ],
      },
    ],
    coorg: [
      {
        theme: 'Mist, Waterfalls & Viewpoints',
        activities: [
          { timeSlot: '08:30 AM', title: 'Mandalpatti Hills Sunrise Ridge', category: 'Nature', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.35), source: 'Tourista Database' },
          { timeSlot: '01:00 PM', title: 'Kodava Home-Style Lunch', category: 'Food', isOutdoor: false, estimatedCost: Math.round(perDayBudget * 0.25) },
          { timeSlot: '03:30 PM', title: 'Abbey Falls Coffee Trail', category: 'Waterfall', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.2), source: 'Tourista Database' },
          { timeSlot: '05:30 PM', title: "Raja's Seat Sunset Point", category: 'Scenic', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.2), source: 'Tourista Database' },
        ],
      },
      {
        theme: 'Fort Heritage & River Island',
        activities: [
          { timeSlot: '09:30 AM', title: 'Madikeri Fort & Museum', category: 'Museum', isOutdoor: false, estimatedCost: Math.round(perDayBudget * 0.15), source: 'Tourista Database' },
          { timeSlot: '12:30 PM', title: 'Coorg Coffee & Spice Roastery Cafe', category: 'Cafe', isOutdoor: false, estimatedCost: Math.round(perDayBudget * 0.25) },
          { timeSlot: '03:00 PM', title: 'Kaveri Nisargadhama Bamboo Walk', category: 'Nature', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.3), source: 'Tourista Database' },
          { timeSlot: '05:30 PM', title: 'Local Honey & Coffee Bean Market', category: 'Shopping', isOutdoor: false, estimatedCost: Math.round(perDayBudget * 0.3) },
        ],
      },
    ],
  };

  let key = '';
  if (lower.includes('mysor') || lower.includes('mysur')) key = 'mysore';
  else if (lower.includes('goa') || lower.includes('panaj')) key = 'goa';
  else if (lower.includes('bengal') || lower.includes('bangal')) key = 'bengaluru';
  else if (lower.includes('coorg') || lower.includes('kodag') || lower.includes('madikeri')) key = 'coorg';

  const templates = key ? cityTemplates[key] : null;

  return dates.map((date, idx) => {
    if (templates && templates.length > 0) {
      const tpl = templates[idx % templates.length];
      return {
        dayNumber: idx + 1,
        date,
        theme: tpl.theme,
        activities: tpl.activities.map((a) => ({ ...a })),
        estimatedDayCost: tpl.activities.reduce((sum, a) => sum + a.estimatedCost, 0),
      };
    }

    const fallbackActivities: ItineraryActivity[] = [
      { timeSlot: '09:30 AM', title: `${destination} Landmark Sightseeing Walk`, category: 'Sightseeing', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.25) },
      { timeSlot: '01:00 PM', title: `Local Heritage Restaurant Lunch`, category: 'Food', isOutdoor: false, estimatedCost: Math.round(perDayBudget * 0.25) },
      { timeSlot: '03:30 PM', title: `${destination} Museum & Cultural Gallery`, category: 'Museum', isOutdoor: false, estimatedCost: Math.round(perDayBudget * 0.25) },
      { timeSlot: '06:00 PM', title: `Evening Market & Viewpoint`, category: 'Market', isOutdoor: true, estimatedCost: Math.round(perDayBudget * 0.25) },
    ];
    return {
      dayNumber: idx + 1,
      date,
      theme: `Day ${idx + 1} in ${destination}`,
      activities: fallbackActivities,
      estimatedDayCost: perDayBudget,
    };
  });
}

export function diffItineraryDay(
  original: ItineraryDay,
  replanned: ItineraryDay,
): { timeSlot: string; before: string; after: string; changed: boolean }[] {
  const maxLen = Math.max(original.activities.length, replanned.activities.length);
  const rows: { timeSlot: string; before: string; after: string; changed: boolean }[] = [];
  for (let i = 0; i < maxLen; i += 1) {
    const a = original.activities[i];
    const b = replanned.activities[i];
    const before = a ? a.title : '—';
    const after = b ? b.title : '—';
    rows.push({
      timeSlot: b?.timeSlot || a?.timeSlot || `Stop ${i + 1}`,
      before,
      after,
      changed: before.trim().toLowerCase() !== after.trim().toLowerCase(),
    });
  }
  return rows;
}
