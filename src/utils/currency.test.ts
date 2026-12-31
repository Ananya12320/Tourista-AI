import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUDGET_CURRENCIES,
  DEFAULT_CURRENCY,
  convertFromUsd,
  formatCurrency,
  formatInrWithUsd,
  formatUsdAsCurrency,
  getCurrencySymbol,
  resolveBudgetCurrency,
} from './currency';

test('defaults to INR and restricts budget options to INR, USD, EUR', () => {
  assert.equal(DEFAULT_CURRENCY, 'INR');
  assert.deepEqual(BUDGET_CURRENCIES, ['INR', 'USD', 'EUR']);
  assert.equal(resolveBudgetCurrency(undefined), 'INR');
  assert.equal(resolveBudgetCurrency('JPY'), 'INR');
  assert.equal(resolveBudgetCurrency('USD'), 'USD');
  assert.equal(resolveBudgetCurrency('EUR'), 'EUR');
});

test('uses expected currency symbols', () => {
  assert.equal(getCurrencySymbol('INR'), '₹');
  assert.equal(getCurrencySymbol('USD'), '$');
  assert.equal(getCurrencySymbol('EUR'), '€');
});

test('converts USD 850/day to approximately ₹71,000/day in INR', () => {
  const inr = convertFromUsd(850, 'INR');
  assert.ok(inr >= 70500 && inr <= 71500, `expected ~71000, got ${inr}`);
  assert.equal(formatUsdAsCurrency(850, 'INR'), '₹70,975');
  assert.equal(formatUsdAsCurrency(850, 'USD'), '$850');
  assert.equal(formatUsdAsCurrency(850, 'EUR'), '€782');
});

test('formats INR using Indian digit grouping and INR-first bracketed USD', () => {
  assert.equal(formatCurrency(125000, 'INR'), '₹1,25,000');
  assert.equal(formatInrWithUsd(850), '₹70,975 ($850)');
});
