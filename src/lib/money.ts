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

/**
 * The currency the user picked in Settings (Dee, Dec 18 2026), or null for
 * Automatic, which follows the phone's region. The store keeps it in step.
 */
let chosenCurrency: string | null = null;

export function setMoneyCurrency(code: string | null | undefined) {
  chosenCurrency = code || null;
}

/** The currency money is shown in right now. */
export function currentCurrency(): string {
  return chosenCurrency ?? currencyCode();
}

/** The currency Automatic would pick from the phone's region. */
export function regionCurrency(): string {
  return currencyCode();
}

/** How many decimals a currency uses: 2 for dollars, 0 for yen. */
function currencyDigits(currency: string): number {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

/** Money in the chosen currency. Amounts are whatever the user typed. */
export function formatMoney(amount: number, currency = currentCurrency()): string {
  const digits = currencyDigits(currency);
  const whole = amount >= 100 || Number.isInteger(amount) || digits === 0;
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      // Whole amounts stay short ($12); cents always show in full ($0.50).
      maximumFractionDigits: whole ? 0 : digits,
      minimumFractionDigits: whole ? 0 : digits,
    }).format(whole ? Math.round(amount) : amount);
  } catch {
    return `${currency} ${whole ? Math.round(amount) : amount.toFixed(2)}`;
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
