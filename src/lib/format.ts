const usd0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const usd2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 });
const int = new Intl.NumberFormat("en-US");

export const money = (n: number | string | null | undefined) => usd0.format(Number(n ?? 0));
export const money2 = (n: number | string | null | undefined) => usd2.format(Number(n ?? 0));
export const num = (n: number | null | undefined) => int.format(n ?? 0);

/** $27,977,913 → "$27.9M+" (rounded down so the "+" is always true). */
export function moneyShort(n: number) {
  if (n >= 1_000_000) return `$${(Math.floor(n / 100_000) / 10).toFixed(1)}M+`;
  if (n >= 1_000) return `$${Math.floor(n / 1_000)}K+`;
  return money(n);
}

export function longDate(d: string | Date | null | undefined) {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d.length === 10 ? d + "T00:00:00Z" : d) : d;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export function monthYear(d: string | Date | null | undefined) {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d.length === 10 ? d + "T00:00:00Z" : d) : d;
  return date.toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
}

export function dateTime(d: string | Date | null | undefined) {
  if (!d) return "";
  return new Date(d).toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
  });
}

export const pct = (part: number, whole: number) => (whole > 0 ? Math.min(100, Math.round((part / whole) * 100)) : 0);

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}
