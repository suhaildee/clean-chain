import type { SpendPeriod } from './habits';

/** Average days in each spend period. A month is a year's average month. */
export const PERIOD_DAYS: Record<SpendPeriod, number> = { day: 1, week: 7, month: 365.25 / 12 };

/** What a spend of `amount` per `period` is per day, to 4 decimal places. */
export function perDay(amount: number, period: SpendPeriod): number {
  return Math.round((amount / PERIOD_DAYS[period]) * 10000) / 10000;
}

/** Turns a daily amount back into the period the user typed it in. */
export function fromPerDay(daily: number, period: SpendPeriod): number {
  return Math.round(daily * PERIOD_DAYS[period] * 100) / 100;
}

export const PERIOD_LABEL: Record<SpendPeriod, string> = { day: 'a day', week: 'a week', month: 'a month' };

/** Money in the phone's own currency. Amounts are whatever the user typed. */
export function formatMoney(amount: number): string {
  const currency = currencyCode();
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      // Whole amounts stay short ($12); cents always show two digits ($0.50).
      maximumFractionDigits: amount >= 100 ? 0 : 2,
      minimumFractionDigits: amount >= 100 || Number.isInteger(amount) ? 0 : 2,
    }).format(amount);
  } catch {
    return Number.isInteger(amount) || amount >= 100 ? `$${Math.round(amount)}` : `$${amount.toFixed(2)}`;
  }
}

function currencyCode(): string {
  try {
    const locale = Intl.NumberFormat().resolvedOptions().locale;
    const region = locale.split('-').pop()?.toUpperCase();
    return (region && REGION_CURRENCY[region]) || 'USD';
  } catch {
    return 'USD';
  }
}

// Main regions only. expo-localization would give this directly, but it isn't
// on the approved dependency list yet.
const REGION_CURRENCY: Record<string, string> = {
  US: 'USD',
  CA: 'CAD',
  GB: 'GBP',
  AU: 'AUD',
  NZ: 'NZD',
  IE: 'EUR',
  DE: 'EUR',
  FR: 'EUR',
  ES: 'EUR',
  IT: 'EUR',
  NL: 'EUR',
  BE: 'EUR',
  AT: 'EUR',
  PT: 'EUR',
  FI: 'EUR',
  AE: 'AED',
  SA: 'SAR',
  IN: 'INR',
  PK: 'PKR',
  SG: 'SGD',
  ZA: 'ZAR',
  SE: 'SEK',
  NO: 'NOK',
  DK: 'DKK',
  CH: 'CHF',
  JP: 'JPY',
  MY: 'MYR',
};
