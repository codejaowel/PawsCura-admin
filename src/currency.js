export const PREMIUM_PLAN_PRICE_PHP = 499;

/**
 * Normalizes a stored payment amount to PHP.
 * Records tagged with currency === 'PHP' are returned as-is; legacy $9.99 USD records map to ₱499.
 */
export function toPhpAmount(amount, currency) {
  const num = Number(amount || 0);
  if (String(currency || '').toUpperCase() === 'PHP') {
    return num;
  }
  if (Math.abs(num - 9.99) < 0.01) {
    return PREMIUM_PLAN_PRICE_PHP;
  }
  return num;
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
