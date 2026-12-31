import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  Home,
  Loader2,
  RefreshCw,
  Sun,
  ThermometerSun,
  TreePine,
} from 'lucide-react';
import {
  fetchTripWeather,
  replanTripDay,
  WeatherReplanResponse,
} from '../../services/mongoService';
import type { CurrencyCode, DayWeather, ItineraryDay } from '../../types';
import { diffItineraryDay } from '../../utils/weather';
import { Button } from '../ui/Button';

interface TripItineraryWeatherProps {
  destination: string;
  startDate?: string;
  endDate?: string;
  currency: CurrencyCode;
  itinerary: ItineraryDay[];
  onAcceptDayUpdate: (updatedDay: ItineraryDay, nextItinerary: ItineraryDay[]) => Promise<void> | void;
  compact?: boolean;
}

function WeatherIcon({ kind, className = 'w-3.5 h-3.5' }: { kind: DayWeather['weatherKind']; className?: string }) {
  switch (kind) {
    case 'sunny':
      return <Sun className={`${className} text-amber-500`} />;
    case 'partly-cloudy':
      return <CloudSun className={`${className} text-sky-500`} />;
    case 'cloudy':
      return <Cloud className={`${className} text-slate-500`} />;
    case 'rain':
      return <CloudRain className={`${className} text-blue-500`} />;
    case 'storm':
      return <CloudLightning className={`${className} text-indigo-500`} />;
    case 'hot':
      return <ThermometerSun className={`${className} text-orange-500`} />;
    default:
      return <CloudSun className={`${className} text-sky-500`} />;
  }
}

export function TripItineraryWeather({
  destination,
  startDate,
  endDate,
  currency,
  itinerary,
  onAcceptDayUpdate,
  compact = false,
}: TripItineraryWeatherProps) {
  const [weatherDays, setWeatherDays] = useState<DayWeather[]>([]);
  const [sourceLabel, setSourceLabel] = useState('');
  const [loadingWeather, setLoadingWeather] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const [replanningDayNum, setReplanningDayNum] = useState<number | null>(null);
  const [replanError, setReplanError] = useState<string | null>(null);
  const [pendingReplan, setPendingReplan] = useState<WeatherReplanResponse | null>(null);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    if (!destination.trim() || itinerary.length === 0) return;
    let active = true;
    setLoadingWeather(true);
    setWeatherError(null);

    fetchTripWeather({
      destination: destination.trim(),
      startDate,
      endDate,
      days: itinerary.length,
    })
      .then((res) => {
        if (!active) return;
        setWeatherDays(res.days);
        setSourceLabel(res.sourceLabel);
      })
      .catch((err) => {
        if (!active) return;
        setWeatherError(
          err instanceof Error ? err.message : 'Unable to fetch weather forecast.',
        );
      })
      .finally(() => {
        if (active) setLoadingWeather(false);
      });

    return () => {
      active = false;
    };
  }, [destination, startDate, endDate, itinerary.length, attempt]);

  const handleReplanDay = async (day: ItineraryDay, weather?: DayWeather) => {
    setReplanningDayNum(day.dayNumber);
    setReplanError(null);
    try {
      const response = await replanTripDay({
        destination,
        day,
        weather: {
          rainChance: weather?.rainChance ?? 72,
          tempMaxC: weather?.tempMaxC ?? 29,
          condition: weather?.condition ?? 'Rain expected',
        },
        currency,
      });
      setPendingReplan(response);
    } catch (err) {
      setReplanError(
        err instanceof Error ? err.message : 'Could not replan this day. Please try again.',
      );
    } finally {
      setReplanningDayNum(null);
    }
  };

  const handleAcceptReplan = async () => {
    if (!pendingReplan || accepting) return;
    setAccepting(true);
    try {
      const updatedDay = pendingReplan.replannedDay;
      const nextItinerary = itinerary.map((d) =>
        d.dayNumber === updatedDay.dayNumber ? updatedDay : d,
      );
      await onAcceptDayUpdate(updatedDay, nextItinerary);
      setPendingReplan(null);
    } catch (err) {
      setReplanError(
        err instanceof Error ? err.message : 'Could not save the updated plan.',
      );
    } finally {
      setAccepting(false);
    }
  };

  if (itinerary.length === 0) return null;

  return (
    <div className="space-y-3">
      {/* Header & Forecast Source */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#5C636A] dark:text-neutral-400">
          Day-by-Day Timetable & Weather
        </p>
        {loadingWeather ? (
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[#176B58] dark:text-emerald-300">
            <Loader2 className="w-3 h-3 animate-spin" />
            Checking forecast...
          </span>
        ) : sourceLabel ? (
          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300">
            {sourceLabel}
          </span>
        ) : null}
      </div>

      {weatherError && (
        <div className="rounded-xl border border-amber-300/70 bg-amber-50 dark:bg-amber-950/30 p-3 flex items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
          <span>{weatherError}</span>
          <button
            type="button"
            onClick={() => setAttempt((a) => a + 1)}
            className="min-h-[36px] inline-flex items-center gap-1 px-2.5 rounded-lg bg-amber-600 text-white font-semibold cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3 h-3" />
            Retry
          </button>
        </div>
      )}

      {replanError && (
        <div className="rounded-xl border border-rose-300/70 bg-rose-50 dark:bg-rose-950/30 p-3 flex items-center justify-between gap-2 text-xs text-rose-900 dark:text-rose-200">
          <span>{replanError}</span>
          <button
            type="button"
            onClick={() => setReplanError(null)}
            className="text-xs font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Daily Timetable Cards */}
      <div className="space-y-3">
        {itinerary.map((day, idx) => {
          const w = weatherDays[idx];
          const hasAlert = Boolean(w?.alert);
          const isReplanning = replanningDayNum === day.dayNumber;

          return (
            <div
              key={`${day.dayNumber}-${day.date || idx}`}
              className="rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50/60 dark:bg-[#0F172A]/70 overflow-hidden"
            >
              {/* Day Header + Weather Chip */}
              <div className="p-3 sm:p-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200/80 dark:border-neutral-800">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#176B58] dark:text-emerald-400">
                      Day {day.dayNumber}
                    </span>
                    <span className="text-sm font-semibold text-[#222222] dark:text-white truncate">
                      {day.theme}
                    </span>
                    {day.weatherReplanned && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                        <Check className="w-3 h-3" />
                        Weather-Adjusted
                      </span>
                    )}
                  </div>
                  {day.date && (
                    <p className="text-[11px] text-[#5C636A] dark:text-neutral-400">
                      {day.date} · Est. {currency} {day.estimatedDayCost.toLocaleString()}
                    </p>
                  )}
                </div>

                {w ? (
                  <div
                    className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-full text-xs font-medium border ${
                      hasAlert
                        ? 'bg-amber-100/90 dark:bg-amber-950/50 border-amber-400/60 text-amber-900 dark:text-amber-200'
                        : 'bg-white dark:bg-[#1E293B] border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200'
                    }`}
                    title={`${w.condition} (${w.sourceLabel})`}
                  >
                    <WeatherIcon kind={w.weatherKind} />
                    <span className="tabular-nums font-semibold">{w.tempMaxC}°C</span>
                    <span className="text-[11px] opacity-80 tabular-nums">{w.rainChance}% rain</span>
                  </div>
                ) : loadingWeather ? (
                  <div className="h-7 w-28 rounded-full skeleton-shimmer" />
                ) : null}
              </div>

              {/* Warning Banner when rain > 60% or extreme heat */}
              {w?.alert && !day.weatherReplanned && (
                <div className="px-3.5 py-2.5 bg-amber-50 dark:bg-amber-950/35 border-b border-amber-200/80 dark:border-amber-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>{w.alert.message} — outdoor plans may be affected.</span>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    loading={isReplanning}
                    onClick={() => void handleReplanDay(day, w)}
                    className="w-full sm:w-auto shrink-0"
                  >
                    Replan My Day
                  </Button>
                </div>
              )}

              {/* Activity Rows */}
              <div className={`${compact ? 'p-2.5' : 'p-3.5'} space-y-2`}>
                {day.activities.map((act, actIdx) => (
                  <div
                    key={`${act.timeSlot}-${act.title}-${actIdx}`}
                    className="flex items-start justify-between gap-2 text-xs bg-white dark:bg-[#1E293B] border border-neutral-200/70 dark:border-neutral-800 rounded-lg p-2.5"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] font-semibold text-[#176B58] dark:text-emerald-400 shrink-0">
                          {act.timeSlot}
                        </span>
                        <span className="font-semibold text-[#222222] dark:text-white">
                          {act.title}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[#5C636A] dark:text-neutral-400">
                        <span className="inline-flex items-center gap-0.5">
                          {act.isOutdoor ? (
                            <TreePine className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Home className="w-3 h-3 text-sky-600" />
                          )}
                          {act.isOutdoor ? 'Outdoor' : 'Indoor'}
                        </span>
                        <span>· {act.category}</span>
                        {act.source === 'Tourista Database' && (
                          <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                            · Tourista DB
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 shrink-0 tabular-nums">
                      {currency} {act.estimatedCost.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Before / After Comparison Modal */}
      {pendingReplan && createPortal(
        <div
          className="fixed inset-0 z-[70] flex items-end md:items-center justify-center bg-black/70 backdrop-blur-xs p-0 md:p-4"
          onClick={() => setPendingReplan(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Compare replanned day"
        >
          <div
            className="w-full md:max-w-2xl max-h-[88dvh] flex flex-col rounded-t-3xl md:rounded-2xl bg-white dark:bg-[#0F172A] border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden text-[#222222] dark:text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800">
              <h3 className="text-base sm:text-lg font-bold">
                Weather-Smart Replan for Day {pendingReplan.originalDay.dayNumber}
              </h3>
              <p className="text-xs text-[#5C636A] dark:text-neutral-400 mt-1">
                {pendingReplan.summary}
              </p>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
              {diffItineraryDay(pendingReplan.originalDay, pendingReplan.replannedDay).map(
                (row) => (
                  <div
                    key={row.timeSlot}
                    className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                      row.changed
                        ? 'border-emerald-400/60 bg-emerald-50/70 dark:bg-emerald-950/25'
                        : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50/60 dark:bg-[#1E293B]'
                    }`}
                  >
                    <span className="font-mono font-semibold text-[#176B58] dark:text-emerald-400">
                      {row.timeSlot}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-1.5">
                      <span className={row.changed ? 'line-through text-neutral-500' : ''}>
                        {row.before}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#176B58] hidden sm:block" />
                      <span className={row.changed ? 'font-semibold text-emerald-800 dark:text-emerald-300' : ''}>
                        {row.after}
                      </span>
                    </div>
                  </div>
                ),
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-[#5C636A] dark:text-neutral-400">
                <span>
                  Original: {currency} {pendingReplan.originalDay.estimatedDayCost.toLocaleString()}
                </span>
                <span className="font-semibold text-[#176B58] dark:text-emerald-300">
                  Updated: {currency} {pendingReplan.replannedDay.estimatedDayCost.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-neutral-200 dark:border-neutral-800 grid grid-cols-2 gap-2.5 shrink-0">
              <Button
                variant="secondary"
                size="md"
                onClick={() => setPendingReplan(null)}
                disabled={accepting}
              >
                Keep Original
              </Button>
              <Button
                variant="primary"
                size="md"
                loading={accepting}
                leftIcon={<Check className="w-4 h-4" />}
                onClick={() => void handleAcceptReplan()}
              >
                Accept New Plan
              </Button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
