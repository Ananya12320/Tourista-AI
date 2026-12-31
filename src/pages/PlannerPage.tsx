import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Compass, DollarSign, MapPin, Sparkles, Wallet } from 'lucide-react';
import { SUPPORTED_CURRENCIES, TOKENS, TRAVEL_STYLES } from '../config/tokens';
import { useAuth } from '../contexts/AuthContext';
import { createTrip } from '../services/mongoService';
import { CurrencyCode, TravelStyle } from '../types';
import { Button } from '../components/ui/Button';
import { ErrorBanner } from '../components/ui/ErrorState';
import { Input, Select } from '../components/ui/Input';

export function PlannerPage() {
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [estimatedBudget, setEstimatedBudget] = useState('2500');
  const [currency, setCurrency] = useState<CurrencyCode>(
    profile?.preferredCurrency ?? 'INR',
  );
  const [travelStyle, setTravelStyle] = useState<TravelStyle>(
    profile?.travelStyle ?? 'balanced',
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    <div className="flex-1 overflow-y-auto px-4 lg:px-8 py-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#222222]">
            AI Travel Planner
          </h1>
          <p className="mt-1 text-sm text-[#5C636A]">
            Define your trip parameters, budget, and travel style to generate a tailored itinerary.
          </p>
        </div>

        <form
          onSubmit={(e) => void handleGeneratePlan(e)}
          className="border border-[#E5E7EB] rounded-[14px] bg-white p-6 sm:p-8 space-y-6"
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

          <div className="pt-4 border-t border-[#E5E7EB] flex items-center justify-between">
            <p className="text-xs text-[#5C636A]">
              {!user
                ? 'Tip: Sign in to save this trip directly to your My Trips dashboard.'
                : 'Trip will be saved to your MongoDB Atlas trips collection.'}
            </p>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={saving}
              leftIcon={<Sparkles className="w-4 h-4" />}
            >
              Generate AI Plan
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
