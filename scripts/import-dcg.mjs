// T-030: import the live "dcg" template pages (causes index, 19 category hubs, guides, guides index,
// editorial policy) with their ORIGINAL markup, for pixel parity (D-14).
//
// The WordPress export only has each page's body, and import-content.mjs rewrites its classes for the
// old rebrand. The live pages wrap that body in a frame added by a template plugin (eyebrow, h1, lede,
// "Last updated", stats, "Keep reading", CTA). This script saves each live page to
// _source/html/pages/<kind>-<slug>.html (fetched once; delete the file to refresh) and writes a `dcg`
// field into content/pages/<kind>-<slug>.json:
//   { eyebrow, title, lede (html), updated: { iso, text }, stats: [{ num, label }], body (html), after (html) }
// Links are mapped to our routes (same rules as import-content.mjs). Lists that come from the DB are
// replaced by a marker the page renders in their place: <!--dcg:causes--> (index list / category cards).
// Inline onclick handlers are dropped; src/components/dcg/dcg-page.tsx handles [data-dcg-target].
//
// Usage: node scripts/import-dcg.mjs
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";

const ROOT = path.resolve(import.meta.dirname, "..");
const SITE = "https://donatecrypto.co";
const UA = "Mozilla/5.0 (compatible; DonateCrypto-rebuild/1.0)";
const SAVE = path.join(ROOT, "_source/html/pages");
const PAGES = path.join(ROOT, "content/pages");
const MEDIA = path.join(ROOT, "public/media");
await fs.mkdir(SAVE, { recursive: true });

// Same mapping as import-content.mjs mapHref (kept in sync by hand; both are one-off importers).
function mapHref(href) {
  if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return href;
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
  if (p === "/" && u.hash === "#dcStepBrowse") return "/donate/";
  const dated = p.match(/^\/\d{4}\/\d{2}\/\d{2}\/([^/]+)\/?$/);
  if (dated) return `/donate-by-country/${dated[1]}/${hash}`;
  if (p.startsWith("/my-donations")) return "/track/";
  if (p.startsWith("/wp-content/uploads/")) {
    const file = p.split("/wp-content/uploads/")[1].replace(/-\d+x\d+(\.\w+)$/, "$1").replace(/\//g, "-");
    if (existsSync(path.join(MEDIA, file))) return `/media/${file}`;
    console.warn("  media not local:", u.href);
    return u.href;
  }
  return p + (p.endsWith("/") || p.includes(".") ? "" : "/") + hash;
}

function mapLinks($, root) {
  $(root)
    .find("a[href]")
    .each((_, a) => $(a).attr("href", mapHref($(a).attr("href"))));
  $(root)
    .find("img[src]")
    .each((_, img) => {
      $(img).attr("src", mapHref($(img).attr("src")));
      $(img).removeAttr("srcset");
    });
  $(root).find("[onclick]").removeAttr("onclick");
}

const wp = JSON.parse(await fs.readFile(path.join(ROOT, "_source/wp/pages.json"), "utf8"));
const dcgSlugs = new Set(wp.filter((p) => p.content.rendered.includes("dcg-")).map((p) => p.slug));

let n = 0;
for (const file of (await fs.readdir(PAGES)).sort()) {
  const jsonPath = path.join(PAGES, file);
  const page = JSON.parse(await fs.readFile(jsonPath, "utf8"));
  if (!dcgSlugs.has(page.slug)) continue;

  const saved = path.join(SAVE, file.replace(/\.json$/, ".html"));
  if (!existsSync(saved)) {
    const res = await fetch(SITE + page.path, { headers: { "User-Agent": UA } });
    if (!res.ok) {
      console.warn("  fetch failed", res.status, page.path);
      continue;
    }
    await fs.writeFile(saved, await res.text());
  }
  const $ = cheerio.load(await fs.readFile(saved, "utf8"));
  const wrap = $(".dcg-root > .dcg-wrap").first();
  if (!wrap.length) {
    console.warn("  no .dcg-wrap:", page.path);
    continue;
  }
  mapLinks($, wrap);

  const body = wrap.children(".dcg-body").first();
  body.find("script").remove();
  body.find("#dcgCauses, .dcg-cc").replaceWith("<!--dcg:causes-->");

  const time = wrap.find(".dcg-updated time").first();
  const after = wrap
    .children()
    .toArray()
    .slice(wrap.children().toArray().indexOf(body[0]) + 1)
    .map((el) => $.html(el))
    .join("");

  page.dcg = {
    eyebrow: wrap.children(".dcg-eyebrow").text().trim(),
    title: wrap.children("h1").text().trim(),
    lede: (wrap.children(".dcg-lede").html() ?? "").trim(),
    updated: { iso: time.attr("datetime") ?? "", text: time.text().trim() },
    stats: wrap
      .find(".dcg-stats > div")
      .toArray()
      .map((d) => ({ num: $(d).find(".dcg-stat-num").text().trim(), label: $(d).find(".dcg-stat-label").text().trim() })),
    body: body.html() ?? "",
    after,
  };
  await fs.writeFile(jsonPath, JSON.stringify(page, null, 2));
  n++;
}
console.log(`dcg pages: ${n}`);
