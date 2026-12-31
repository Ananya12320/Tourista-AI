import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import {
  BUDGET_CURRENCIES,
  BudgetCurrencyCode,
  CURRENCY_RATES_FROM_USD,
  convertFromUsd,
  formatCurrency,
  formatInrWithUsd,
  getCurrencySymbol,
  resolveBudgetCurrency,
} from '../utils/currency';

interface ExpenseCategory {
  id: string;
  label: string;
  amount: number;
}

// Base estimates stored in USD and converted accurately into the selected currency
const TIER_MULTIPLIERS = {
  budget: { hotel: 50, food: 30, transport: 200, activities: 40, local: 25, misc: 20 },
  standard: { hotel: 150, food: 70, transport: 500, activities: 90, local: 50, misc: 40 },
  premium: { hotel: 400, food: 180, transport: 1200, activities: 250, local: 120, misc: 100 },
};

export function BudgetPage() {
  const navigate = useNavigate();

  const [destination, setDestination] = useState('Kyoto, Japan');
  const [durationDays, setDurationDays] = useState(5);
  const [travellers, setTravellers] = useState(2);
  const [tier, setTier] = useState<'budget' | 'standard' | 'premium'>('standard');
  const [currency, setCurrency] = useState<BudgetCurrencyCode>('INR');

  const [customExpenses, setCustomExpenses] = useState<{
    transport: number;
    accommodation: number;
    food: number;
    activities: number;
    localTransport: number;
    misc: number;
  } | null>(null);

  const baseMultiplier = TIER_MULTIPLIERS[tier];

  const calculated = useMemo(() => {
    const days = Math.max(1, durationDays);
    const people = Math.max(1, travellers);

    const accommodationUsd =
      customExpenses?.accommodation ?? baseMultiplier.hotel * days * Math.ceil(people / 2);
    const foodUsd = customExpenses?.food ?? baseMultiplier.food * days * people;
    const transportUsd = customExpenses?.transport ?? baseMultiplier.transport * people;
    const activitiesUsd = customExpenses?.activities ?? baseMultiplier.activities * days * people;
    const localTransportUsd = customExpenses?.localTransport ?? baseMultiplier.local * days * people;
    const miscUsd = customExpenses?.misc ?? baseMultiplier.misc * days * people;

    const totalUsd =
      accommodationUsd + foodUsd + transportUsd + activitiesUsd + localTransportUsd + miscUsd;

    const total = convertFromUsd(totalUsd, currency);
    const perPerson = convertFromUsd(totalUsd / people, currency);
    const perDay = convertFromUsd(totalUsd / days, currency);

    const categories: ExpenseCategory[] = [
      { id: 'accommodation', label: 'Accommodation', amount: convertFromUsd(accommodationUsd, currency) },
      { id: 'food', label: 'Food & Dining', amount: convertFromUsd(foodUsd, currency) },
      { id: 'transport', label: 'Main Transportation', amount: convertFromUsd(transportUsd, currency) },
      { id: 'activities', label: 'Activities & Sightseeing', amount: convertFromUsd(activitiesUsd, currency) },
      { id: 'localTransport', label: 'Local Transportation', amount: convertFromUsd(localTransportUsd, currency) },
      { id: 'misc', label: 'Miscellaneous', amount: convertFromUsd(miscUsd, currency) },
    ];

    return { totalUsd, total, perPerson, perDay, categories };
  }, [durationDays, travellers, customExpenses, baseMultiplier, currency]);

  const handleCategoryChange = (id: string, displayVal: number) => {
    const rate = CURRENCY_RATES_FROM_USD[currency] || 1;
    const valUsd = Math.max(0, displayVal) / rate;
    const current = customExpenses || {
      transport: (calculated.categories.find((c) => c.id === 'transport')?.amount ?? 0) / rate,
      accommodation:
        (calculated.categories.find((c) => c.id === 'accommodation')?.amount ?? 0) / rate,
      food: (calculated.categories.find((c) => c.id === 'food')?.amount ?? 0) / rate,
      activities: (calculated.categories.find((c) => c.id === 'activities')?.amount ?? 0) / rate,
      localTransport:
        (calculated.categories.find((c) => c.id === 'localTransport')?.amount ?? 0) / rate,
      misc: (calculated.categories.find((c) => c.id === 'misc')?.amount ?? 0) / rate,
    };

    setCustomExpenses({
      ...current,
      [id]: valUsd,
    });
  };
  void handleCategoryChange;

  const handleResetTier = () => {
    setCustomExpenses(null);
  };

  const handleDiscussWithAI = () => {
    const totalLabel =
      currency === 'INR'
        ? formatInrWithUsd(calculated.totalUsd)
        : `${formatCurrency(calculated.total, currency)} (${formatInrWithUsd(calculated.totalUsd)})`;
    const prompt = `Review my estimated travel budget for ${destination}: Total ${totalLabel} for ${travellers} travellers over ${durationDays} days (${tier} tier). Provide suggestions on where we can optimize costs or if any category seems miscalculated.`;
    navigate('/', { state: { initialPrompt: prompt } });
  };

  return (
    <div className="flex-1 overflow-y-auto px-3.5 sm:px-4 lg:px-8 py-5 sm:py-8">
      <div className="max-w-5xl mx-auto space-y-6 sm:space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#222222] dark:text-[#F8FAFC]">
              Smart Budget Planner
            </h1>
            <p className="mt-1 text-sm text-[#5C636A] dark:text-[#94A3B8]">
              Estimate, compare, and fine-tune trip expenses across accommodation, dining, and transit.
            </p>
          </div>
          <Button
            variant="primary"
            size="md"
            leftIcon={<MessageSquare className="w-4 h-4" />}
            onClick={handleDiscussWithAI}
            className="w-full sm:w-auto shrink-0"
          >
            Optimize with AI Assistant
          </Button>
        </div>

        {/* Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 bg-[#F7F7F7] dark:bg-[#1E293B] p-4 sm:p-5 rounded-[14px] border border-[#E5E7EB] dark:border-[#334155]">
          <Input
            label="Destination"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
          />
          <Input
            type="number"
            min="1"
            max="90"
            label="Duration (Days)"
            value={durationDays}
            onChange={(e) => setDurationDays(parseInt(e.target.value) || 1)}
          />
          <Input
            type="number"
            min="1"
            max="30"
            label="Travellers"
            value={travellers}
            onChange={(e) => setTravellers(parseInt(e.target.value) || 1)}
          />
          <Select
            label="Comfort Tier"
            value={tier}
            onChange={(e) => {
              setTier(e.target.value as 'budget' | 'standard' | 'premium');
              setCustomExpenses(null);
            }}
          >
            <option value="budget">Budget-Friendly</option>
            <option value="standard">Standard Comfort</option>
            <option value="premium">Premium Luxury</option>
          </Select>
          <Select
            label="Currency"
            value={currency}
            onChange={(e) => setCurrency(resolveBudgetCurrency(e.target.value))}
          >
            {BUDGET_CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c} ({getCurrencySymbol(c)})
              </option>
            ))}
          </Select>
        </div>

        {/* Summary Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
          <div className="border border-[#E5E7EB] dark:border-[#334155] rounded-[14px] bg-white dark:bg-[#1E293B] p-5 sm:p-6 space-y-2 shadow-xs">
            <p className="text-xs font-medium text-[#5C636A] dark:text-[#94A3B8]">Total Estimated Expenses</p>
            <p className="text-2xl font-semibold text-[#222222] dark:text-[#F8FAFC] tabular-nums">
              {formatCurrency(calculated.total, currency)}
            </p>
            <p className="text-xs text-[#5C636A] dark:text-[#94A3B8]">
              * Estimates based on {tier} tier for {durationDays} days.
            </p>
          </div>

          <div className="border border-[#E5E7EB] dark:border-[#334155] rounded-[14px] bg-white dark:bg-[#1E293B] p-5 sm:p-6 space-y-2 shadow-xs">
            <p className="text-xs font-medium text-[#5C636A] dark:text-[#94A3B8]">Cost Per Traveller</p>
            <p className="text-2xl font-semibold text-[#176B58] dark:text-emerald-400 tabular-nums">
              {formatCurrency(calculated.perPerson, currency)}
            </p>
            <p className="text-xs text-[#5C636A] dark:text-[#94A3B8]">
              Divided equally among {travellers} travellers.
            </p>
          </div>

          <div className="border border-[#E5E7EB] dark:border-[#334155] rounded-[14px] bg-white dark:bg-[#1E293B] p-5 sm:p-6 space-y-2 shadow-xs">
            <p className="text-xs font-medium text-[#5C636A] dark:text-[#94A3B8]">Daily Estimated Expenses</p>
            <p className="text-2xl font-semibold text-[#222222] dark:text-[#F8FAFC] tabular-nums">
              {formatCurrency(calculated.perDay, currency)} / day
            </p>
            <p className="text-xs text-[#5C636A] dark:text-[#94A3B8]">
              Average burn rate across the trip duration.
            </p>
          </div>
        </div>

        {/* Category Breakdown */}
        <div className="border border-[#E5E7EB] dark:border-[#334155] rounded-[14px] bg-white dark:bg-[#1E293B] p-5 sm:p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-[#222222] dark:text-[#F8FAFC]">
              Category Breakdown
            </h2>
            {customExpenses && (
              <Button variant="secondary" size="sm" onClick={handleResetTier}>
                Reset to Tier Defaults
              </Button>
            )}
          </div>

          <div className="space-y-4">
            {calculated.categories.map((cat) => {
              const pct = calculated.total > 0 ? (cat.amount / calculated.total) * 100 : 0;
              return (
                <div key={cat.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-[#222222] dark:text-[#F8FAFC] min-w-0 truncate">{cat.label}</span>
                    <span className="tabular-nums font-semibold text-[#222222] dark:text-[#F8FAFC] shrink-0">
                      {formatCurrency(cat.amount, currency)} ({Math.round(pct)}%)
                    </span>
                  </div>
                  <div className="h-2 w-full bg-[#F7F7F7] dark:bg-[#0F172A] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#176B58] dark:bg-emerald-500 rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
