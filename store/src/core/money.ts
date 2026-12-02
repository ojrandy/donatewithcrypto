/** Money is always integer cents. These helpers refuse anything else. */

export function assertCents(n: number, what = "amount"): number {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error(`${what} must be a non-negative integer number of cents, got ${n}`);
  return n;
}

export function mulCents(unitCents: number, qty: number): number {
  const out = assertCents(unitCents, "unit price") * qty;
  if (!Number.isSafeInteger(out)) throw new Error("line total overflow");
  return out;
}

export function formatCents(cents: number, currency: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
}

/**
 * Converts an order total into the coin's smallest unit, rounding UP so the store is never short.
 * coinPriceCents = price of one whole coin in the order currency.
 */
export function toCoinBaseUnits(totalCents: number, coinPriceCents: number, decimals: number): bigint {
  assertCents(totalCents, "total");
  if (!Number.isSafeInteger(coinPriceCents) || coinPriceCents <= 0) throw new Error("coin price must be a positive integer");
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) throw new Error("bad coin decimals");
  const num = BigInt(totalCents) * 10n ** BigInt(decimals);
  const den = BigInt(coinPriceCents);
  return (num + den - 1n) / den;
}

/** "12345678" with 8 decimals -> "0.12345678" (trailing zeros trimmed). */
export function formatBaseUnits(base: string | bigint, decimals: number): string {
  const s = BigInt(base).toString().padStart(decimals + 1, "0");
  if (decimals === 0) return s;
  const whole = s.slice(0, -decimals);
  const frac = s.slice(-decimals).replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole;
}
