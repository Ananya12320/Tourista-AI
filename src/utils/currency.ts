import type { CurrencyCode } from '../types';

export const DEFAULT_CURRENCY: CurrencyCode = 'INR';

export const BUDGET_CURRENCIES = ['INR', 'USD', 'EUR'] as const;
export type BudgetCurrencyCode = (typeof BUDGET_CURRENCIES)[number];

export const CURRENCY_RATES_FROM_USD: Record<CurrencyCode, number> = {
  USD: 1,
  INR: 83.5,
  EUR: 0.92,
  GBP: 0.79,
  JPY: 155,
  AUD: 1.52,
  CAD: 1.37,
};

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
  AUD: 'A$',
  CAD: 'C$',
};

export function resolveBudgetCurrency(code?: string | null): BudgetCurrencyCode {
  if (code && (BUDGET_CURRENCIES as readonly string[]).includes(code)) {
    return code as BudgetCurrencyCode;
  }
  return 'INR';
}

export function getCurrencySymbol(currency: CurrencyCode): string {
  return CURRENCY_SYMBOLS[currency] ?? `${currency} `;
}

export function convertFromUsd(amountUsd: number, currency: CurrencyCode): number {
  const rate = CURRENCY_RATES_FROM_USD[currency] ?? 1;
  return amountUsd * rate;
}

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const rounded = Math.round(amount);
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  const formatted = rounded.toLocaleString(locale);
  return `${getCurrencySymbol(currency)}${formatted}`;
}

export function formatUsdAsCurrency(amountUsd: number, currency: CurrencyCode): string {
  return formatCurrency(convertFromUsd(amountUsd, currency), currency);
}

export function formatInrWithUsd(amountUsd: number): string {
  return `${formatUsdAsCurrency(amountUsd, 'INR')} (${formatCurrency(amountUsd, 'USD')})`;
}
