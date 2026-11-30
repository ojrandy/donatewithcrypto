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
};
export type CountryPost = Omit<ContentPage, "kind"> & {
  oldPath: string;
  countrySlug: string | null;
  lang: string;
  date: string;
  excerpt: string;
  image: string | null;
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
  return pages.filter((p): p is ContentPage => !!p).map(({ html: _html, faq: _faq, ...rest }) => rest);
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
    .map(({ html: _html, faq: _faq, ...rest }) => rest)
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
