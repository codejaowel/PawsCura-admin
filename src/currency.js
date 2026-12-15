export const USD_TO_PHP_RATE = 64.1;
export const PREMIUM_PLAN_PRICE_USD = 9.99;
export const PREMIUM_PLAN_PRICE_PHP = Number((PREMIUM_PLAN_PRICE_USD * USD_TO_PHP_RATE).toFixed(2));

/**
 * Converts a stored payment amount to PHP.
 * Records tagged with currency === 'PHP' are returned as-is; legacy/mobile USD records are converted.
 */
export function toPhpAmount(amount, currency) {
  const num = Number(amount || 0);
  if (String(currency || '').toUpperCase() === 'PHP') {
    return num;
  }
  return Number((num * USD_TO_PHP_RATE).toFixed(2));
}

export function formatPhp(amount) {
  return `₱${Number(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function isCustomerPayment(p) {
  const method = String(p?.method || '').trim().toLowerCase();
  const status = String(p?.status || '').trim().toLowerCase();
  if (method === 'admin allocation') return false;
  if (status === 'admin granted' || status === 'admin cancelled') return false;
  return true;
}
