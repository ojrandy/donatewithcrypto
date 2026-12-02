import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { cacheLife } from "next/cache";

/** Static editorial content imported from the old site (see scripts/import-content.mjs). */
export type Hero = { title: string; eyebrow: string; lede: string; updated: string };
export type ContentPage = {
  slug: string;
  kind: "page" | "guide" | "category";
  path: string;
  title: string;
  seo: { title: string; description: string };
  hero: Hero;
  modified: string;
  faq: { q: string; a: string }[];
  html: string;
  /** Live "dcg" template frame + body with its original markup (scripts/import-dcg.mjs, D-14). */
  dcg?: DcgContent;
  /** Live Elementor page: its entry-content HTML + <body> classes (scripts/import-elementor-pages.mjs, D-19). */
  el?: { elementorId?: string; bodyClass: string; html: string };
};
export type DcgContent = {
  eyebrow: string;
  title: string;
  /** HTML */
  lede: string;
  updated: { iso: string; text: string };
  /** Live snapshot; pages backed by the DB pass their own numbers instead (D-05). */
  stats: { num: string; label: string }[];
  /** HTML of .dcg-body. `<!--dcg:causes-->` marks where a DB-rendered cause list goes. */
  body: string;
  /** HTML after .dcg-body: Keep reading, CTA, contact link. */
  after: string;
};
export type CountryPost = Omit<ContentPage, "kind"> & {
  oldPath: string;
  countrySlug: string | null;
  lang: string;
  date: string;
  excerpt: string;
  image: string | null;
  /** Live post with its original markup (scripts/import-posts.mjs, D-16). */
  live?: {
    title: string;
    author: string;
    published: string;
    lang: string;
    dir: string;
    /** HTML of .dc-cp */
    body: string;
    prev: { href: string; title: string } | null;
    next: { href: string; title: string } | null;
    /** yyyy-mm-dd the copy was saved (the date live's tracker stamps show) */
    snapshot: string;
  };
};
export type FaqGroup = { id: string; title: string; items: { q: string; a: string }[] };

const DIR = path.join(process.cwd(), "content");

async function readJson<T>(rel: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(path.join(DIR, rel), "utf8")) as T;
  } catch {
    return null;
  }
}

/** Live Yoast head values per local path (scripts/import-seo.mjs, D-23). */
export type LiveSeo = { t: string; d?: string; ot?: string; od?: string; type?: string; img?: string; pub?: string; mod?: string };

export async function getLiveSeo(pathname: string) {
  "use cache";
  cacheLife("max");
  const all = await readJson<Record<string, LiveSeo>>("seo.json");
  return all?.[pathname] ?? null;
}

export async function getPage(kind: ContentPage["kind"], slug: string) {
  "use cache";
  cacheLife("max");
  return readJson<ContentPage>(`pages/${kind}-${slug}.json`);
}

export async function listPages(kind: ContentPage["kind"]) {
  "use cache";
  cacheLife("max");
  const files = (await fs.readdir(path.join(DIR, "pages"))).filter((f) => f.startsWith(`${kind}-`));
  const pages = await Promise.all(files.map((f) => readJson<ContentPage>(`pages/${f}`)));
  return pages.filter((p): p is ContentPage => !!p).map(({ html: _html, faq: _faq, dcg: _dcg, el: _el, ...rest }) => rest);
}

export async function getPost(slug: string) {
  "use cache";
  cacheLife("max");
  return readJson<CountryPost>(`posts/${slug}.json`);
}

export async function listPosts() {
  "use cache";
  cacheLife("max");
  const files = await fs.readdir(path.join(DIR, "posts"));
  const posts = await Promise.all(files.map((f) => readJson<CountryPost>(`posts/${f}`)));
  return posts
    .filter((p): p is CountryPost => !!p)
    .map(({ html: _html, faq: _faq, live: _live, ...rest }) => rest)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function getFaq() {
  "use cache";
  cacheLife("max");
  return (await readJson<FaqGroup[]>("faq.json")) ?? [];
}

export async function getRelatedOrgs() {
  "use cache";
  cacheLife("max");
  return (await readJson<{ name: string; role: string; achievement: string }[]>("related-orgs.json")) ?? [];
}

export type CountryMeta = { slug: string; localName: string | null; localLang: string | null; localDir: string | null };

/** Native-language country names shown next to the English name. */
export async function getCountryMeta() {
  "use cache";
  cacheLife("max");
  const list = (await readJson<CountryMeta[]>("countries.json")) ?? [];
  return Object.fromEntries(
    list.map((c) => [c.slug, { localName: c.localName, localLang: c.localLang, localDir: c.localDir }]),
  ) as Record<string, Omit<CountryMeta, "slug">>;
}

export type ImpactHistory = { years: { year: number; amount: number }[]; report: string | null; snapshotDate: string };

export async function getImpactHistory() {
  "use cache";
  cacheLife("max");
  return (await readJson<ImpactHistory>("impact.json")) ?? { years: [], report: null, snapshotDate: new Date(0).toISOString() };
}

/* ------------------------------------------------------------------ homepage (T-020/T-021) */
// All three files are copied from the live homepage so its curated order and carousels match.

/** Homepage donate-card order: category slugs, then cause slugs per category. */
export type HomeOrder = { categories: string[]; causes: Record<string, string[]> };
export async function getHomeOrder() {
  "use cache";
  cacheLife("max");
  return (await readJson<HomeOrder>("home-order.json")) ?? { categories: [], causes: {} };
}

/** "Causes donors are backing this year" pool: lead causes first, the rest shuffled per visit. */
export type HomeTopCause = { slug: string; lead: boolean; image: string | null };
export async function getHomeTopCauses() {
  "use cache";
  cacheLife("max");
  return (await readJson<{ causes: HomeTopCause[] }>("home-top-causes.json"))?.causes ?? [];
}

/** "Source: …" line under a cause's description, for the causes that have one (live .dccp-source). */
export async function getCauseSource(slug: string) {
  "use cache";
  cacheLife("max");
  return (await readJson<{ sources: Record<string, string> }>("cause-sources.json"))?.sources[slug] ?? null;
}

type LangText = { text: string; lang?: string | null; dir?: string | null };
/** "Where your crypto gift goes" carousel cards (section.dccc). */
export type HomeCountryCard = {
  post: string;
  image: string | null;
  objectPosition: string | null;
  alt: string;
  flag: string | null;
  name: LangText;
  localName: LangText | null;
  title: string;
  titleLang: string | null;
  titleDir: string | null;
  excerpt: string;
  exLang: string | null;
  exDir: string | null;
  more: string;
  moreLang: string | null;
};
export async function getHomeCountryCards() {
  "use cache";
  cacheLife("max");
  return (await readJson<{ cards: HomeCountryCard[] }>("home-countries.json"))?.cards ?? [];
}
