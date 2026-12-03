import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { asc, eq, and, gt, ne, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { getCountryMeta, getHomeOrder, listPosts } from "./content";
import { longDate, monthYear } from "./format";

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
  "slug" | "name" | "shortDesc" | "categorySlug" | "countrySlug" | "totalRaised" | "donors" | "yearRaised" | "yearGoal" | "verifiedOn"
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
      verifiedOn: schema.causes.verifiedOn,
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
  return db.select().from(schema.coins).where(and(eq(schema.coins.enabled, true), ne(schema.coins.address, ""))).orderBy(asc(schema.coins.sort));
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

/** Everything the donation widget needs, in one cached call.
 *  Categories and causes come in the live homepage's curated order (content/home-order.json),
 *  with each cause's partner box, verification date and funding figures (P-21, T-022). */
export async function getDonateData() {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.causes, TAGS.coins);
  const db = await getDb();
  const [rows, categories, countries, coins, order, posts, meta] = await Promise.all([
    db
      .select({
        slug: schema.causes.slug,
        name: schema.causes.name,
        shortDesc: schema.causes.shortDesc,
        categorySlug: schema.causes.categorySlug,
        countrySlug: schema.causes.countrySlug,
        partner: schema.causes.partner,
        verifiedOn: schema.causes.verifiedOn,
        totalRaised: schema.causes.totalRaised,
        donors: schema.causes.donors,
        yearRaised: schema.causes.yearRaised,
        yearGoal: schema.causes.yearGoal,
      })
      .from(schema.causes)
      .where(eq(schema.causes.published, true))
      .orderBy(asc(schema.causes.name)),
    getCategories(),
    getCountries(),
    getCoins(),
    getHomeOrder(),
    listPosts(),
    getCountryMeta(),
  ]);
  // "About giving in <country>" links: each country's post. English-slug posts are in English;
  // the others are written in the country's language (the importer tags every post "en").
  const countryPosts: Record<string, { href: string; title: string; lang: string; dir: string }> = {};
  for (const p of posts) {
    if (!p.countrySlug || countryPosts[p.countrySlug]) continue;
    const m = meta[p.countrySlug];
    const english = p.slug.startsWith("donate-crypto-") || !m?.localLang;
    countryPosts[p.countrySlug] = {
      href: `/donate-by-country/${p.slug}/`,
      title: p.title,
      lang: english ? "en" : m.localLang!,
      dir: english ? "ltr" : (m.localDir ?? "ltr"),
    };
  }
  const countryName = new Map(countries.map((c) => [c.slug, c.name]));
  const catRank = new Map(order.categories.map((s, i) => [s, i]));
  const causeRank = new Map(Object.values(order.causes).flatMap((list) => list.map((s, i) => [s, i] as const)));
  const byRank = <T,>(rank: Map<string, number>, key: (x: T) => string) => (a: T, b: T) =>
    (rank.get(key(a)) ?? 1e6) - (rank.get(key(b)) ?? 1e6);
  const shortDay = (d: string | null) =>
    d ? new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";

  return {
    goalYear: new Date().getFullYear(),
    countryPosts,
    causes: [...rows].sort(byRank(causeRank, (c) => c.slug)).map((c) => {
      const p = c.partner;
      return {
        slug: c.slug,
        name: c.name,
        desc: c.shortDesc,
        cat: c.categorySlug,
        country: c.countrySlug,
        countryName: countryName.get(c.countrySlug) ?? c.countrySlug,
        partner: p?.name ?? null,
        partnerInfo: p
          ? {
              name: p.name,
              country: p.country,
              registrations: p.registrations,
              track: p.details.find((d) => d.label === "Track record")?.text ?? null,
              verified: longDate(c.verifiedOn),
              verifiedShort: shortDay(c.verifiedOn),
            }
          : null,
        totals: {
          raised: c.totalRaised,
          donors: c.donors,
          since: monthYear(c.verifiedOn),
          year: c.yearRaised,
          goal: c.yearGoal,
        },
      };
    }),
    categories: [...categories]
      .sort(byRank(catRank, (c) => c.slug))
      .map((c) => ({ slug: c.slug, name: c.name, shortDesc: c.shortDesc, icon: c.icon })),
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
