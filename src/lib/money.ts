/** Money in the phone's own currency. Amounts are whatever the user typed. */
export function formatMoney(amount: number): string {
  const currency = currencyCode();
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: amount >= 100 ? 0 : 2,
      minimumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `$${Math.round(amount)}`;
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
  US: 'USD', CA: 'CAD', GB: 'GBP', AU: 'AUD', NZ: 'NZD', IE: 'EUR', DE: 'EUR', FR: 'EUR', ES: 'EUR',
  IT: 'EUR', NL: 'EUR', BE: 'EUR', AT: 'EUR', PT: 'EUR', FI: 'EUR', AE: 'AED', SA: 'SAR', IN: 'INR',
  PK: 'PKR', SG: 'SGD', ZA: 'ZAR', SE: 'SEK', NO: 'NOK', DK: 'DKK', CH: 'CHF', JP: 'JPY', MY: 'MYR',
};
