// Converts the WordPress export (_source/wp/*.json) and scraped HTML (_source/html)
// into clean, framework-neutral JSON in ./content, and downloads media into ./public/media.
// Run: node scripts/import-content.mjs   (re-runnable)
import fs from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";
import * as cheerio from "cheerio";
import sanitizeHtml from "sanitize-html";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "_source");
const OUT = path.join(ROOT, "content");
const MEDIA_DIR = path.join(ROOT, "public", "media");
const SITE = "https://donatecrypto.co";
const UA = "Mozilla/5.0 (site migration)";

const readJson = async (p) => JSON.parse(await fs.readFile(p, "utf8"));
const writeJson = async (p, data) => {
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, JSON.stringify(data, null, 2));
};
const decode = (s) => cheerio.load(`<p>${s ?? ""}</p>`)("p").text().trim();
const clean = (s) => (s ?? "").replace(/\s+/g, " ").trim();
const slugify = (s) =>
  s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const pages = await readJson(path.join(SRC, "wp", "pages.json"));
const posts = await readJson(path.join(SRC, "wp", "posts.json"));
const media = await readJson(path.join(SRC, "wp", "media.json"));
const live = await readJson(path.join(SRC, "live.json"));
const pageBySlug = Object.fromEntries(pages.map((p) => [p.slug, p]));
const postSlugs = new Set(posts.map((p) => p.slug));

/* ------------------------------------------------------------------ media */

const mediaMap = new Map(); // original URL (any size) -> /media/<file>
async function localMedia(url) {
  if (!url) return null;
  const abs = url.startsWith("http") ? url : SITE + url;
  if (!abs.includes("/wp-content/uploads/")) return abs;
  // Always store the full-size original; strip WordPress size suffix (-300x225).
  const original = abs.replace(/-\d+x\d+(\.\w+)$/, "$1").split("?")[0];
  if (mediaMap.has(original)) return mediaMap.get(original);
  const rel = original.split("/wp-content/uploads/")[1]; // 2026/10/foo.jpg
  const file = rel.replace(/\//g, "-");
  const dest = path.join(MEDIA_DIR, file);
  const local = `/media/${file}`;
  mediaMap.set(original, local);
  try {
    await fs.access(dest);
  } catch {
    const res = await fetch(original, { headers: { "User-Agent": UA } });
    if (!res.ok) {
      console.warn("  media failed", res.status, original);
      mediaMap.set(original, null);
      return null;
    }
    await fs.mkdir(MEDIA_DIR, { recursive: true });
    await fs.writeFile(dest, Buffer.from(await res.arrayBuffer()));
  }
  return local;
}

/* ------------------------------------------------------------------ links */

// Map an old donatecrypto.co URL to its new path on the rebuilt site.
function mapHref(href) {
  if (!href || href.startsWith("#")) return href;
  let u;
  try {
    u = new URL(href, SITE);
  } catch {
    return href;
  }
  if (u.hostname !== "donatecrypto.co" && u.hostname !== "www.donatecrypto.co") return href;
  const p = u.pathname;
  const hash = u.hash === "#dcStepBrowse" ? "" : u.hash;
  if (p === "/cause/" && u.searchParams.get("id")) return `/cause/${u.searchParams.get("id")}/`;
  if (p === "/" && u.searchParams.get("cause")) return `/donate/?cause=${u.searchParams.get("cause")}`;
  if (p === "/" && (u.hash === "#dcStepBrowse")) return "/donate/";
  const dated = p.match(/^\/\d{4}\/\d{2}\/\d{2}\/([^/]+)\/?$/);
  if (dated) return `/donate-by-country/${dated[1]}/${hash}`;
  if (p.startsWith("/my-donations")) return "/track/";
  if (p.startsWith("/wp-content/uploads/")) return mediaMap.get(u.href.replace(/-\d+x\d+(\.\w+)$/, "$1")) ?? u.href;
  return p + (p.endsWith("/") || p.includes(".") ? "" : "/") + hash;
}

/* ------------------------------------------------------------------ html cleaning */

// Old class names → small set of semantic classes styled by our own CSS.
function mapClass(c) {
  if (/^(dcg-)?cards(-2)?$|^dcg-cards/.test(c)) return "cards";
  if (/^dcg-card$/.test(c)) return "card";
  if (/-funnel$/.test(c)) return "funnel";
  if (/-bars$/.test(c)) return "bars";
  if (/-bar-row$/.test(c)) return "bar-row";
  if (/-bar-label$/.test(c)) return "bar-label";
  if (/-bar-track$/.test(c)) return "bar-track";
  if (/-bar-fill$/.test(c)) return "bar-fill";
  if (/-bar-val$/.test(c)) return "bar-val";
  if (/-card-t$/.test(c)) return "card-title";
  if (/-card-s$/.test(c)) return "card-text";
  if (/-card-go$/.test(c)) return "card-go";
  if (/-card-icon$|-benefit-icon$/.test(c)) return "icon";
  if (/-warn$/.test(c)) return "callout callout-warn";
  if (/-tip$|-note$/.test(c)) return "callout callout-tip";
  if (/-key$|-box$|-panel$/.test(c)) return "callout";
  if (/-label$/.test(c) && !/stat-label|bar-label/.test(c)) return "label";
  if (/steps$/.test(c)) return "steps";
  if (/-stats$/.test(c)) return "stats";
  if (/-stat$/.test(c)) return "stat";
  if (/-stat-num$/.test(c)) return "stat-num";
  if (/-stat-label$/.test(c)) return "stat-label";
  if (/-coins$/.test(c)) return "coins";
  if (/-coin$/.test(c)) return "coin";
  if (/-coin-name$/.test(c)) return "coin-name";
  if (/-coin-net$/.test(c)) return "coin-net";
  if (/-coin-dot$/.test(c)) return "coin-dot";
  if (/^dc-partner$/.test(c)) return "partner";
  if (/-partner-facts$/.test(c)) return "partner-facts";
  if (/-partner-label$/.test(c)) return "label";
  if (/-mono$/.test(c)) return "mono";
  if (/-muted$/.test(c)) return "muted";
  if (/^wp-block-button__link$/.test(c)) return "button";
  if (/^dc-reviewed$|^dc-closing$/.test(c)) return "note";
  return null;
}

function cleanHtml(html, { dropSelectors = [] } = {}) {
  const $ = cheerio.load(html, null, false);
  $("style, script, noscript, nav, button, input, label, form, select, textarea, iframe").remove();
  $("[class*='jump'], .dcq-search, .dcq-empty").remove();
  for (const s of dropSelectors) $(s).remove();
  // HTML comments (the WP snippets contain editor notes)
  $("*").contents().filter((_, n) => n.type === "comment").remove();
  $("[class]").each((_, el) => {
    const mapped = new Set(
      ($(el).attr("class") || "").split(/\s+/).map(mapClass).filter(Boolean).flatMap((c) => c.split(" ")),
    );
    if (mapped.size) $(el).attr("class", [...mapped].join(" "));
    else $(el).removeAttr("class");
  });
  $("a[href]").each((_, el) => $(el).attr("href", mapHref($(el).attr("href"))));
  $("img").each((_, el) => {
    const src = $(el).attr("src");
    $(el).attr("data-src-orig", src);
    $(el).removeAttr("srcset").removeAttr("sizes");
  });
  let out = sanitizeHtml($.html(), {
    allowedTags: [
      "h2", "h3", "h4", "p", "ul", "ol", "li", "a", "strong", "em", "b", "i", "blockquote", "table", "thead",
      "tbody", "tr", "th", "td", "details", "summary", "code", "br", "img", "figure", "figcaption", "hr",
      "div", "section", "article", "span", "small", "sup", "sub", "abbr",
      "svg", "path", "circle", "rect", "polygon", "polyline", "line", "g", "text",
    ],
    allowedAttributes: {
      "*": ["class", "id", "lang", "dir"],
      div: ["class", "id", "lang", "dir", "style"],
      a:["href", "class", "id", "lang", "dir"],
      img: ["src", "alt", "width", "height", "data-src-orig", "class"],
      td: ["colspan", "rowspan", "class"],
      th: ["colspan", "rowspan", "scope", "class"],
      details: ["class", "id"],
      svg: ["viewbox", "viewBox", "width", "height", "aria-hidden", "fill", "class"],
      path: ["d", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "fill", "opacity"],
      circle: ["cx", "cy", "r", "stroke", "stroke-width", "fill"],
      rect: ["x", "y", "width", "height", "rx", "stroke", "stroke-width", "fill"],
      polygon: ["points", "fill", "opacity", "stroke", "stroke-width"],
      polyline: ["points", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin"],
      line: ["x1", "y1", "x2", "y2", "stroke", "stroke-width", "stroke-linecap"],
      g: ["fill", "stroke"],
      text: ["x", "y", "font-family", "font-weight", "font-size", "fill", "text-anchor"],
    },
    allowedStyles: { div: { width: [/^\d{1,3}(\.\d+)?%$/] } },
    allowedSchemes: ["http", "https", "mailto"],
    parser: { lowerCaseAttributeNames: false },
  });
  // Re-pass to unwrap wrapper divs/spans that carry no meaning anymore.
  const $2 = cheerio.load(out, null, false);
  for (let pass = 0; pass < 4; pass++) {
    $2("div:not([class]):not([id]), section:not([class]):not([id]), span:not([class]):not([id]):not([lang])").each(
      (_, el) => {
        $2(el).replaceWith($2(el).contents());
      },
    );
  }
  $2("p").each((_, el) => {
    if (!$2(el).text().trim() && !$2(el).find("img").length) $2(el).remove();
  });
  // Some stat blocks list number/label as bare siblings — pair them into .stat cards.
  $2(".stat-num").each((_, el) => {
    const num = $2(el);
    if (num.parent().hasClass("stat")) return;
    const label = num.next(".stat-label");
    const card = $2('<div class="stat"></div>');
    num.before(card);
    card.append(num);
    if (label.length) card.append(label);
  });
  return $2.html().replace(/\n\s*\n+/g, "\n").trim();
}

async function localizeImages(html) {
  const $ = cheerio.load(html, null, false);
  for (const el of $("img").toArray()) {
    const local = await localMedia($(el).attr("data-src-orig") || $(el).attr("src"));
    if (local) $(el).attr("src", local);
    else $(el).remove();
    $(el).removeAttr("data-src-orig");
    $(el).attr("loading", "lazy");
  }
  return $.html();
}

/** Pulls the hero (eyebrow / h1 / lede / updated) out of a page so we can render our own hero. */
function extractHero(html) {
  const $ = cheerio.load(html, null, false);
  const h1 = $("h1").first();
  const hero = { title: clean(h1.text()), eyebrow: "", lede: "", updated: "" };
  const eyebrow = $("[class$='-eyebrow']").first();
  if (eyebrow.length) {
    hero.eyebrow = clean(eyebrow.text());
    eyebrow.remove();
  }
  const lede = $("[class$='-lede'], [class$='-intro'], [class$='-sub']").first();
  if (lede.length && lede.is("p")) {
    hero.lede = clean(lede.text());
    lede.remove();
  }
  const updated = $("[class$='-updated']").first();
  if (updated.length) {
    hero.updated = clean(updated.text()).replace(/^Last updated:?\s*/i, "");
    updated.remove();
  } else {
    $("p").each((_, el) => {
      const t = clean($(el).text());
      if (!hero.updated && /^Last (updated|reviewed)\b/i.test(t) && t.length < 80) {
        hero.updated = t.replace(/^Last (updated|reviewed):?\s*/i, "");
        $(el).remove();
      }
    });
  }
  h1.remove();
  return { hero, html: $.html() };
}

function seo(p) {
  const y = p.yoast_head_json || {};
  return {
    title: decode(y.title || p.title.rendered).replace(/\s*[|–-]\s*DonateCrypto\s*$/i, ""),
    description: decode(y.description || y.og_description || ""),
  };
}

/** Collect FAQ-style <details> into {q, a} pairs (for JSON-LD). */
function extractFaq(html) {
  const $ = cheerio.load(html, null, false);
  return $("details")
    .toArray()
    .map((el) => ({
      q: clean($(el).find("summary").first().text()),
      a: clean($(el).clone().find("summary").remove().end().text()),
    }))
    .filter((x) => x.q && x.a);
}

/* ------------------------------------------------------------------ homepage data (JS literals) */

const homeHtml = pageBySlug["donatecrypto"].content.rendered;
function jsLiteral(source, name) {
  const start = source.indexOf(`var ${name} =`);
  if (start < 0) throw new Error(`no ${name}`);
  let i = source.indexOf("=", start) + 1;
  while (/\s/.test(source[i])) i++;
  const open = source[i];
  const close = open === "[" ? "]" : "}";
  let depth = 0, inStr = null, esc = false;
  for (let j = i; j < source.length; j++) {
    const ch = source[j];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") inStr = ch;
    else if (ch === open) depth++;
    else if (ch === close && --depth === 0) {
      const literal = source.slice(i, j + 1);
      // Evaluate the bare literal in an empty sandbox (no globals, short timeout).
      return vm.runInNewContext(`(${literal})`, Object.create(null), { timeout: 1000 });
    }
  }
  throw new Error(`unterminated ${name}`);
}

const CAT_DESC = jsLiteral(homeHtml, "CAT_DESC");
const CAT_ICON = jsLiteral(homeHtml, "CAT_ICON");
const COINS = jsLiteral(homeHtml, "COINS");
const ALIASES = jsLiteral(homeHtml, "DC_CAUSE_ALIASES");
const RELATED_ORGS = jsLiteral(homeHtml, "RELATED_ORGS");

/* ------------------------------------------------------------------ categories */

const causesHub = cheerio.load(pageBySlug["causes"].content.rendered);
const categories = [];
causesHub("section.dcg-cause-group").each((i, el) => {
  const id = causesHub(el).attr("id").replace(/^cat-/, "");
  const name = clean(causesHub(el).find("h2").first().clone().children().remove().end().text());
  categories.push({ slug: id, name, shortDesc: CAT_DESC[name] ?? "", icon: CAT_ICON[name] ?? "", sort: i });
});
const catByName = Object.fromEntries(categories.map((c) => [c.name, c]));
console.log(`categories: ${categories.length}`);

/* ------------------------------------------------------------------ countries (index page) */

const $c = cheerio.load(await fs.readFile(path.join(SRC, "html", "donate-by-country.html"), "utf8"));
const ldCountries = {};
$c("script[type='application/ld+json']").each((_, el) => {
  const data = JSON.parse($c(el).text());
  for (const node of data["@graph"] ?? []) {
    if (node["@type"] === "ItemList") for (const it of node.itemListElement) ldCountries[it.name] = it.url;
  }
});
const countries = [];
$c("li.dbc-card").each((_, el) => {
  const card = $c(el);
  const h2 = card.find("h2").first();
  const local = h2.find(".dbc-local");
  const name = clean(h2.clone().children().remove().end().text());
  const guideUrl = ldCountries[name];
  const guideSlug = guideUrl ? guideUrl.replace(/\/$/, "").split("/").pop() : null;
  const k = live.k?.[name];
  countries.push({
    slug: card.attr("id") || slugify(name),
    name,
    localName: clean(local.text()) || null,
    localLang: local.attr("lang") || null,
    localDir: local.attr("dir") || null,
    region: card.attr("data-region") || "",
    guideSlug: guideSlug && postSlugs.has(guideSlug) ? guideSlug : null,
    distributed: k ? k[0] : 0,
    donors: k ? k[1] : 0,
    summary: "",
    image: null,
    guideTitle: null,
  });
});
// Causes that work across borders are listed under a "Global" pseudo-country.
if (live.k?.Global) {
  countries.push({
    slug: "global", name: "Global", localName: null, localLang: null, localDir: null, region: "Global",
    guideSlug: null, distributed: live.k.Global[0], donors: live.k.Global[1], summary: "", image: null, guideTitle: null,
  });
}
const countryByName = Object.fromEntries(countries.map((c) => [c.name, c]));
console.log(`countries: ${countries.length}`);

/* ------------------------------------------------------------------ causes */

const slugs = await readJson(path.join(SRC, "cause-slugs.json"));
const causes = [];
const missing = [];
for (const slug of slugs) {
  let html;
  try {
    html = await fs.readFile(path.join(SRC, "html", "causes", `${slug}.html`), "utf8");
  } catch {
    missing.push(slug);
    continue;
  }
  const $ = cheerio.load(html);
  const root = $(".dccp-root");
  const categoryName = clean(root.find(".dccp-eyebrow").text());
  const countryName = clean(root.find(".dccp-loc").first().text());
  const story = [];
  let funds = [];
  let current = null;
  root.find(".dccp-story").children().each((_, el) => {
    const tag = el.tagName;
    if (tag === "h2") {
      current = { heading: clean($(el).text()), paragraphs: [] };
      story.push(current);
    } else if (tag === "p" && current) current.paragraphs.push(clean($(el).text()));
    else if (tag === "ul") funds = $(el).find("li").toArray().map((li) => clean($(li).text()));
  });
  const storySections = story.filter((s) => s.paragraphs.length);
  const partnerEl = root.find(".dccp-partner");
  const partner = partnerEl.length
    ? {
        name: clean(partnerEl.find(".dccp-partner-name").clone().children().remove().end().text()),
        country: clean(partnerEl.find(".dccp-partner-name span").text()).replace(/^·\s*/, ""),
        registrations: partnerEl.find(".dccp-partner-reg").toArray().map((e) => clean($(e).text())),
        summary: clean(partnerEl.find(".dccp-partner-how").text()),
        details: partnerEl
          .find(".dccp-partner-track")
          .toArray()
          .map((e) => {
            const label = clean($(e).find("strong").first().text()).replace(/:$/, "");
            const text = clean($(e).clone().find("strong").first().remove().end().text());
            return { label, text };
          }),
      }
    : null;
  const verifiedText = clean(partnerEl.find(".dccp-partner-verified").text());
  const vm_ = verifiedText.match(/on (\d{1,2} \w+ \d{4})/);
  const verifiedOn = vm_ ? new Date(vm_[1] + " UTC").toISOString().slice(0, 10) : null;

  // Country context (shared across causes in a country)
  const country = countryByName[countryName];
  if (country && !country.summary) {
    country.summary = clean(root.find(".dccp-country-sum").text());
    const guide = root.find("a.dccp-guide");
    country.guideTitle = clean(guide.find(".dccp-guide-title").text()) || null;
    const img = guide.find("img").attr("src");
    if (img) country.image = await localMedia(img);
  }
  const stats = live.c?.[slug] ?? [];
  causes.push({
    slug,
    name: clean(root.find("h1").first().text()),
    categorySlug: catByName[categoryName]?.slug ?? null,
    countrySlug: country?.slug ?? null,
    shortDesc: clean(root.find(".dccp-desc").text()),
    story: storySections,
    funds,
    partner,
    verifiedOn,
    totalRaised: Math.round(stats[0] ?? 0),
    donors: Math.round(stats[1] ?? 0),
    yearRaised: Math.round(stats[4] ?? 0),
    yearGoal: Math.round(stats[5] ?? 0),
  });
}
const broken = causes.filter((c) => !c.categorySlug || !c.countrySlug || !c.name);
console.log(`causes: ${causes.length} (missing html: ${missing.length}, unresolved: ${broken.length})`);
if (broken.length) console.log(broken.map((b) => `  ${b.slug} cat=${b.categorySlug} country=${b.countrySlug}`).join("\n"));

/* ------------------------------------------------------------------ coins */

const coins = [];
for (const [i, c] of COINS.entries()) {
  coins.push({
    key: c.key,
    label: c.label,
    ticker: c.ticker,
    network: c.network,
    networkFull: c.networkFull,
    txFormat: c.txFormat,
    address: c.address,
    explorer: c.explorer,
    color: c.color,
    sort: i,
  });
  // Coin logos are stored locally so the site has no runtime dependency on CoinGecko.
  const dest = path.join(ROOT, "public", "coins", `${c.key}.png`);
  try {
    await fs.access(dest);
  } catch {
    const res = await fetch(c.logo, { headers: { "User-Agent": UA } });
    if (res.ok) {
      await fs.mkdir(path.dirname(dest), { recursive: true });
      await fs.writeFile(dest, Buffer.from(await res.arrayBuffer()));
    } else console.warn("  coin logo failed", c.key);
  }
}

/* ------------------------------------------------------------------ pages & guides */

const PAGE_SKIP = new Set(["donatecrypto", "my-donations", "cause", "donate-by-country"]);
const pagesOut = [];
for (const p of pages) {
  if (PAGE_SKIP.has(p.slug)) continue;
  const parent = pages.find((x) => x.id === p.parent)?.slug ?? null;
  const kind = parent === "guides" ? "guide" : parent === "causes" ? "category" : "page";
  // The Impact page's figures are filled in server-side by a plugin, so use the rendered page.
  const raw =
    p.slug === "impact"
      ? cheerio.load(await fs.readFile(path.join(SRC, "html", "impact.html"), "utf8"))(".entry-content").html()
      : p.content.rendered;
  const { hero, html } = extractHero(raw);
  const body = await localizeImages(
    cleanHtml(html, {
      dropSelectors: kind === "category" ? [".dcg-cc", "[class*='dcg-cc']"] : p.slug === "causes" ? [".dcg-cause-group"] : [],
    }),
  );
  const out = {
    slug: p.slug,
    kind,
    path: kind === "guide" ? `/guides/${p.slug}/` : kind === "category" ? `/causes/${p.slug}/` : `/${p.slug}/`,
    title: decode(p.title.rendered),
    seo: seo(p),
    hero: { ...hero, title: hero.title || decode(p.title.rendered) },
    modified: p.modified_gmt + "Z",
    faq: extractFaq(raw),
    html: body,
  };
  pagesOut.push(out);
  await writeJson(path.join(OUT, "pages", `${kind}-${p.slug}.json`), out);
}
console.log(`pages: ${pagesOut.length} (${pagesOut.filter((p) => p.kind === "guide").length} guides, ${pagesOut.filter((p) => p.kind === "category").length} category hubs)`);

/* ------------------------------------------------------------------ country guide posts */

let postCount = 0;
for (const p of posts) {
  const featured = p.featured_media ? media.find((m) => m.id === p.featured_media) : null;
  const raw = p.content.rendered;
  const { hero, html } = extractHero(raw);
  const country = countries.find((c) => c.guideSlug === p.slug);
  const out = {
    slug: p.slug,
    path: `/donate-by-country/${p.slug}/`,
    oldPath: new URL(p.link).pathname,
    title: decode(p.title.rendered),
    seo: seo(p),
    hero: { ...hero, title: hero.title || decode(p.title.rendered) },
    countrySlug: country?.slug ?? null,
    lang: p.yoast_head_json?.og_locale?.slice(0, 2) ?? "en",
    date: p.date_gmt + "Z",
    modified: p.modified_gmt + "Z",
    excerpt: decode(p.excerpt.rendered).slice(0, 300),
    image: featured ? await localMedia(featured.source_url) : country?.image ?? null,
    faq: extractFaq(raw),
    html: await localizeImages(cleanHtml(html)),
  };
  await writeJson(path.join(OUT, "posts", `${p.slug}.json`), out);
  postCount++;
}
console.log(`country posts: ${postCount}`);

/* ------------------------------------------------------------------ FAQ (custom accordion) */

function faqGroups(html) {
  const $ = cheerio.load(html);
  return $(".dcq-cat")
    .toArray()
    .map((cat) => ({
      id: ($(cat).attr("id") || "").replace(/^cat-/, ""),
      title: clean($(cat).find("h2").first().text()),
      items: $(cat)
        .find(".dcq-item")
        .toArray()
        .map((it) => ({
          q: clean($(it).find(".dcq-q span").first().text()),
          a: cleanHtml($(it).find(".dcq-a").html() || ""),
        })),
    }));
}
const faq = faqGroups(pageBySlug["faq"].content.rendered);
await writeJson(path.join(OUT, "faq.json"), faq);
console.log(`faq: ${faq.reduce((n, g) => n + g.items.length, 0)} questions in ${faq.length} groups`);

/* ------------------------------------------------------------------ impact history */

{
  const $i = cheerio.load(await fs.readFile(path.join(SRC, "html", "impact.html"), "utf8"));
  const years = [];
  $i(".dci-bar-row").each((_, el) => {
    const label = clean($i(el).find(".dci-bar-label").text());
    const m = label.match(/^(\d{4})/);
    const val = Number(clean($i(el).find(".dci-bar-val").text()).replace(/[^\d]/g, ""));
    if (m && !years.some((y) => y.year === Number(m[1]))) years.push({ year: Number(m[1]), amount: val });
  });
  const pdfHref = $i("a[href$='.pdf']").first().attr("href");
  const report = pdfHref ? await localMedia(pdfHref) : null;
  await writeJson(path.join(OUT, "impact.json"), { years, report, snapshotDate: live.now });
  console.log(`impact: ${years.length} years, report ${report ?? "none"}`);
}

/* ------------------------------------------------------------------ site stats & misc */

await writeJson(path.join(OUT, "categories.json"), categories);
await writeJson(path.join(OUT, "countries.json"), countries);
await writeJson(path.join(OUT, "causes.json"), causes);
await writeJson(path.join(OUT, "coins.json"), coins);
await writeJson(path.join(OUT, "aliases.json"), ALIASES);
await writeJson(path.join(OUT, "related-orgs.json"), RELATED_ORGS);
await writeJson(path.join(OUT, "site-stats.json"), {
  totalDonated: live.g?.[0] ?? 0,
  donors: live.g?.[1] ?? 0,
  grants: Number(String(live.v?.grants_n ?? "2000").replace(/\D/g, "")),
  feePercent: 0,
  coins: coins.length,
  causes: causes.length,
  countries: countries.filter((c) => c.slug !== "global").length,
  categories: categories.length,
  sinceYear: 2021,
  foundedYear: 1999,
  updated: live.now,
});
console.log(`coins: ${coins.length}, aliases: ${Object.keys(ALIASES).length}, media files: ${[...mediaMap.values()].filter(Boolean).length}`);
