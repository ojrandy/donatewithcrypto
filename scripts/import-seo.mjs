// SEO import (T-042, QA-22): reads Yoast's head tags from every saved live page in _source/html and writes
// content/seo.json keyed by our local path: { t: <title>, d: <meta description>, ot/od: og title/description
// when they differ from t/d, type: og:type, img: og:image (local), pub/mod: article times }.
// Site-wide figures in the copy become tokens filled from getSiteStats() at render time (D-05):
//   {{totalM}} "$27M+", {{total}} "$27,977,913", {{donorsK}} "108,000+", {{donors}} "108,339".
//   node scripts/import-seo.mjs
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "_source/html");
const MEDIA = path.join(ROOT, "public/media");

const decode = (s) =>
  s
    ?.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();

function tags(html) {
  const head = html.slice(0, html.indexOf("</head>"));
  const meta = (attr, name) => {
    const tag = [...head.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]).find((t) => new RegExp(`${attr}=["']${name}["']`, "i").test(t));
    return decode(tag?.match(/content="([^"]*)"/i)?.[1] ?? tag?.match(/content='([^']*)'/i)?.[1]);
  };
  return {
    title: decode(head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]),
    description: meta("name", "description"),
    ogTitle: meta("property", "og:title"),
    ogDescription: meta("property", "og:description"),
    ogType: meta("property", "og:type"),
    ogImage: meta("property", "og:image"),
    published: meta("property", "article:published_time"),
    modified: meta("property", "article:modified_time"),
  };
}

// Live upload URL → our copy: /media/<yyyy>-<mm>-<file> (import-posts.mjs naming), else the brand image.
function image(u) {
  if (!u) return undefined;
  const p = new URL(u).pathname.split("/wp-content/uploads/")[1];
  if (!p) return undefined;
  if (/donatecrypto-bigger-text/.test(p)) return undefined; // the site default (seo.ts)
  for (const f of [p.replace(/\//g, "-"), p.replace(/-\d+x\d+(\.\w+)$/, "$1").replace(/\//g, "-")]) if (fs.existsSync(path.join(MEDIA, f))) return `/media/${f}`;
  console.warn("  og:image not local:", u);
  return undefined;
}

const STAT_TOKENS = [
  [/\$\d{1,3}(?:,\d{3}){2,}/g, "{{total}}"],
  [/\$\d+(?:\.\d)?M\+/g, "{{totalM}}"],
  [/\b\d{1,3},000\+/g, "{{donorsK}}"],
  [/\b1\d{2},\d{3}\b(?= donors)/g, "{{donors}}"],
];
const tokenize = (s) => STAT_TOKENS.reduce((acc, [re, tok]) => acc?.replace(re, tok), s);

const files = [
  ["home.html", "/"],
  ["impact.html", "/impact/"],
  ["donate-by-country.html", "/donate-by-country/"],
  ...fs.readdirSync(path.join(SRC, "pages")).flatMap((f) => {
    const m = f.match(/^(page|category|guide)-(.+)\.html$/);
    if (!m || m[2] === "404") return [];
    const local = m[1] === "category" ? `/causes/${m[2]}/` : m[1] === "guide" ? `/guides/${m[2]}/` : `/${m[2]}/`;
    return [[`pages/${f}`, local]];
  }),
  ...fs.readdirSync(path.join(SRC, "causes")).map((f) => [`causes/${f}`, `/cause/${f.replace(/\.html$/, "")}/`]),
  ...fs.readdirSync(path.join(SRC, "posts")).map((f) => [`posts/${f}`, `/donate-by-country/${f.replace(/\.html$/, "")}/`]),
];

const out = {};
for (const [file, local] of files) {
  const t = tags(fs.readFileSync(path.join(SRC, file), "utf8"));
  if (!t.title) {
    console.warn("  no <title>:", file);
    continue;
  }
  const e = { t: tokenize(t.title), d: tokenize(t.description) };
  if (t.ogTitle && t.ogTitle !== t.title) e.ot = tokenize(t.ogTitle);
  if (t.ogDescription && t.ogDescription !== t.description) e.od = tokenize(t.ogDescription);
  if (t.ogType && t.ogType !== "website") e.type = t.ogType;
  const img = image(t.ogImage);
  if (img) e.img = img;
  if (t.published) e.pub = t.published;
  if (t.modified) e.mod = t.modified;
  out[local] = e;
}
const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync(path.join(ROOT, "content/seo.json"), JSON.stringify(sorted, null, 1) + "\n");
const tokened = Object.entries(sorted).filter(([, e]) => JSON.stringify(e).includes("{{"));
console.log(`content/seo.json: ${Object.keys(sorted).length} pages; stat tokens in ${tokened.map(([p]) => p).join(", ") || "none"}`);
