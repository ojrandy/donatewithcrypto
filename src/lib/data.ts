import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { asc, eq, and, gt, sql } from "drizzle-orm";
import { getDb, schema } from "./db";

/** Cache tags — dashboard mutations call updateTag() with these. */
export const TAGS = {
  causes: "causes",
  coins: "coins",
  stats: "stats",
  countries: "countries",
} as const;

export type SiteStats = {
  totalDonated: number;
  donors: number;
  grants: number;
  feePercent: number;
  coins: number;
  causes: number;
  countries: number;
  categories: number;
  sinceYear: number;
  foundedYear: number;
  updated: string;
};

export type Category = typeof schema.categories.$inferSelect;
export type Country = typeof schema.countries.$inferSelect;
export type Cause = typeof schema.causes.$inferSelect;
export type Coin = typeof schema.coins.$inferSelect;

/** Lightweight cause shape used for lists, search and the donation picker. */
export type CauseSummary = Pick<
  Cause,
  "slug" | "name" | "shortDesc" | "categorySlug" | "countrySlug" | "totalRaised" | "donors" | "yearRaised" | "yearGoal"
> & { partnerName: string | null };

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("days");
  cacheTag(TAGS.causes);
  const db = await getDb();
  return db.select().from(schema.categories).orderBy(asc(schema.categories.sort));
}

export async function getCountries(): Promise<Country[]> {
  "use cache";
  cacheLife("days");
  cacheTag(TAGS.countries, TAGS.causes);
  const db = await getDb();
  return db.select().from(schema.countries).orderBy(asc(schema.countries.name));
}

export async function getCauseSummaries(): Promise<CauseSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.causes);
  const db = await getDb();
  const rows = await db
    .select({
      slug: schema.causes.slug,
      name: schema.causes.name,
      shortDesc: schema.causes.shortDesc,
      categorySlug: schema.causes.categorySlug,
      countrySlug: schema.causes.countrySlug,
      totalRaised: schema.causes.totalRaised,
      donors: schema.causes.donors,
      yearRaised: schema.causes.yearRaised,
      yearGoal: schema.causes.yearGoal,
      partner: schema.causes.partner,
    })
    .from(schema.causes)
    .where(eq(schema.causes.published, true))
    .orderBy(asc(schema.causes.name));
  return rows.map(({ partner, ...r }) => ({ ...r, partnerName: partner?.name ?? null }));
}

export async function getCause(slug: string): Promise<Cause | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.causes, `cause:${slug}`);
  const db = await getDb();
  const [row] = await db
    .select()
    .from(schema.causes)
    .where(and(eq(schema.causes.slug, slug), eq(schema.causes.published, true)));
  return row ?? null;
}

export async function getCoins(): Promise<Coin[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.coins);
  const db = await getDb();
  return db.select().from(schema.coins).where(eq(schema.coins.enabled, true)).orderBy(asc(schema.coins.sort));
}

export async function getSiteStats(): Promise<SiteStats> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.stats, TAGS.causes);
  const db = await getDb();
  const [row] = await db.select().from(schema.settings).where(eq(schema.settings.key, "site_stats"));
  const stored = (row?.value ?? {}) as Partial<SiteStats>;
  // Counts are always derived from live data so they can never disagree across pages.
  const [causes, countries, categories, coins] = await Promise.all([
    getCauseSummaries(),
    getCountries(),
    getCategories(),
    getCoins(),
  ]);
  const usedCountries = new Set(causes.map((c) => c.countrySlug));
  usedCountries.delete("global");
  return {
    totalDonated: 0,
    donors: 0,
    grants: 0,
    feePercent: 0,
    sinceYear: 2021,
    foundedYear: 1999,
    updated: new Date().toISOString(),
    ...stored,
    causes: causes.length,
    countries: countries.filter((c) => usedCountries.has(c.slug)).length,
    categories: categories.length,
    coins: coins.length,
  };
}

/** Everything the donation widget needs, in one cached call. */
export async function getDonateData() {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.causes, TAGS.coins);
  const [causes, categories, countries, coins] = await Promise.all([
    getCauseSummaries(),
    getCategories(),
    getCountries(),
    getCoins(),
  ]);
  return {
    causes: causes.map((c) => ({
      slug: c.slug,
      name: c.name,
      desc: c.shortDesc,
      cat: c.categorySlug,
      country: c.countrySlug,
      partner: c.partnerName,
    })),
    categories: categories.map((c) => ({ slug: c.slug, name: c.name, icon: c.icon })),
    countries: countries.map((c) => ({ slug: c.slug, name: c.name })),
    coins: coins.map((c) => ({
      key: c.key,
      label: c.label,
      ticker: c.ticker,
      network: c.network,
      networkFull: c.networkFull,
      txFormat: c.txFormat,
      address: c.address,
      explorer: c.explorer,
      color: c.color,
    })),
  };
}
export type DonateData = Awaited<ReturnType<typeof getDonateData>>;

/** USD confirmed in the dashboard after the given date, grouped by calendar year. */
export async function getConfirmedByYearSince(since: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.stats);
  const db = await getDb();
  const D = schema.donations;
  const rows = await db
    .select({
      year: sql<number>`extract(year from ${D.confirmedAt})::int`,
      usd: sql<number>`coalesce(sum(${D.confirmedUsd}), 0)::float`,
    })
    .from(D)
    .where(and(eq(D.status, "confirmed"), gt(D.confirmedAt, new Date(since))))
    .groupBy(sql`1`);
  return Object.fromEntries(rows.map((r) => [r.year, Math.round(r.usd)])) as Record<number, number>;
}
