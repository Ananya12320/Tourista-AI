import { FormEvent, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CloudSun, Sparkles } from 'lucide-react';
import { SUPPORTED_CURRENCIES, TOKENS, TRAVEL_STYLES } from '../config/tokens';
import { useAuth } from '../contexts/AuthContext';
import { createTrip } from '../services/mongoService';
import { CurrencyCode, ItineraryDay, TravelStyle } from '../types';
import { buildDefaultItinerary } from '../utils/weather';
import { TripItineraryWeather } from '../components/trips/TripItineraryWeather';
import { Button } from '../components/ui/Button';
import { ErrorBanner } from '../components/ui/ErrorState';
import { Input, Select } from '../components/ui/Input';

export function PlannerPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, profile } = useAuth();

  const routeState = (location.state as { destination?: string; title?: string } | null) || null;

  const [title, setTitle] = useState(routeState?.title ?? '');
  const [destination, setDestination] = useState(routeState?.destination ?? '');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [estimatedBudget, setEstimatedBudget] = useState('12000');
  const [currency, setCurrency] = useState<CurrencyCode>(
    profile?.preferredCurrency ?? 'INR',
  );
  const [travelStyle, setTravelStyle] = useState<TravelStyle>(
    profile?.travelStyle ?? 'balanced',
  );

  const [previewItinerary, setPreviewItinerary] = useState<ItineraryDay[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (routeState?.destination) setDestination(routeState.destination);
    if (routeState?.title) setTitle(routeState.title);
  }, [routeState?.destination, routeState?.title]);

  const handlePreviewWeather = () => {
    setError(null);
    const cleanDest = destination.trim();
    if (!cleanDest) {
      setError('Enter a destination first to check weather and build your day-by-day plan.');
      return;
    }
    const budgetNum = parseFloat(estimatedBudget) || 12000;
    const generated = buildDefaultItinerary(cleanDest, budgetNum, startDate || undefined, endDate || undefined);
    setPreviewItinerary(generated);
  };

  const handleGeneratePlan = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanDest = destination.trim();
    if (!cleanDest) {
      setError('Please specify a destination.');
      return;
    }

    const cleanTitle = title.trim() || `Trip to ${cleanDest}`;
    const budgetNum = parseFloat(estimatedBudget) || 2000;
    const itineraryToSave =
      previewItinerary.length > 0
        ? previewItinerary
        : buildDefaultItinerary(cleanDest, budgetNum, startDate || undefined, endDate || undefined);

    let tripId: string | undefined;

    if (user) {
      setSaving(true);
      try {
        const created = await createTrip(user.uid, {
          title: cleanTitle,
          destination: cleanDest,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          estimatedBudget: budgetNum,
          currency,
          status: 'planning',
          itinerary: itineraryToSave,
        });
        tripId = created.id;
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Unable to save trip record.',
        );
        setSaving(false);
        return;
      } finally {
        setSaving(false);
      }
    }

    const prompt = `Plan a detailed trip to ${cleanDest} (${cleanTitle}). Style: ${travelStyle}. Budget: ${currency} ${budgetNum}. Dates: ${startDate || 'Flexible'} to ${endDate || 'Flexible'}. Include a day-by-day itinerary and a cost breakdown across lodging, dining, transit, and activities.`;

    navigate('/', {
      state: {
        initialPrompt: prompt,
        tripId,
      },
    });
  };

  return (
    <div className="flex-1 overflow-y-auto px-3.5 sm:px-4 lg:px-8 py-5 sm:py-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#222222] dark:text-[#F8FAFC]">
            AI Travel Planner
          </h1>
          <p className="mt-1 text-sm text-[#5C636A] dark:text-[#94A3B8]">
            Define your trip parameters, budget, and travel style to generate a tailored itinerary.
          </p>
        </div>

        <form
          onSubmit={(e) => void handleGeneratePlan(e)}
          className="border border-[#E5E7EB] dark:border-[#334155] rounded-[14px] bg-white dark:bg-[#1E293B] p-4 sm:p-8 space-y-5 sm:space-y-6"
        >
          {error && (
            <ErrorBanner
              title="Planner Notice"
              message={error}
              onDismiss={() => setError(null)}
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Trip Title"
              placeholder="e.g., Autumn in Kyoto & Tokyo"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={TOKENS.limits.tripTitleMax}
            />
            <Input
              label="Destination *"
              placeholder="e.g., Kyoto, Japan"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              maxLength={TOKENS.limits.destinationMax}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              type="date"
              label="Start Date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <Input
              type="date"
              label="End Date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              type="number"
              min="0"
              max="10000000"
              label="Estimated Budget"
              value={estimatedBudget}
              onChange={(e) => setEstimatedBudget(e.target.value)}
            />
            <Select
              label="Currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            >
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <Select
              label="Travel Style"
              value={travelStyle}
              onChange={(e) => setTravelStyle(e.target.value as TravelStyle)}
            >
              {TRAVEL_STYLES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#334155] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm md:text-xs text-[#5C636A] dark:text-[#94A3B8]">
              {!user
                ? 'Tip: Sign in to save this trip directly to your My Trips dashboard.'
                : 'Trip will be saved to your MongoDB Atlas trips collection.'}
            </p>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
              <Button
                type="button"
                variant="secondary"
                size="lg"
                leftIcon={<CloudSun className="w-4 h-4" />}
                onClick={handlePreviewWeather}
                className="w-full sm:w-auto"
              >
                Preview Weather &amp; Itinerary
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={saving}
                leftIcon={<Sparkles className="w-4 h-4" />}
                className="w-full sm:w-auto"
              >
                Generate AI Plan
              </Button>
            </div>
          </div>
        </form>

        {previewItinerary.length > 0 && destination.trim() && (
          <section className="border border-[#E5E7EB] dark:border-[#334155] rounded-[14px] bg-white dark:bg-[#1E293B] p-4 sm:p-6">
            <TripItineraryWeather
              destination={destination.trim()}
              startDate={startDate || undefined}
              endDate={endDate || undefined}
              currency={currency}
              itinerary={previewItinerary}
              onAcceptDayUpdate={(_updated, next) => {
                setPreviewItinerary(next);
              }}
            />
          </section>
        )}
      </div>
    </div>
  );
}
