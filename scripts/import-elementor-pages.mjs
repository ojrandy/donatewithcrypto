// T-035: import the live Elementor pages (about, how-we-vet, for-nonprofits, faq, contact, legal) with
// their ORIGINAL markup, for pixel parity (D-19). Each live page is one Elementor container holding an
// HTML widget (a .dcX-root block). The saved copies are _source/html/pages/page-<slug>.html (fetched
// by this script if missing). Writes `el` into content/pages/page-<slug>.json:
//   { elementorId, bodyClass, html }   html = .entry-content inner HTML without <style>, <script> and
//   comments (the styles are ported as src/styles/dc/el-<slug>.css; the scripts' behaviour is in
//   src/components/el/*), links mapped to our routes.
// Usage: node scripts/import-elementor-pages.mjs
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";

const ROOT = path.resolve(import.meta.dirname, "..");
const SITE = "https://donatecrypto.co";
const UA = "Mozilla/5.0 (compatible; DonateCrypto-rebuild/1.0)";
export const EL_PAGES = ["about", "how-we-vet-causes", "for-nonprofits", "faq", "contact", "privacy-policy", "terms-of-use", "cookie-policy", "accessibility"];

// Same mapping as import-content.mjs / import-dcg.mjs.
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
    if (existsSync(path.join(ROOT, "public/media", file))) return `/media/${file}`;
    console.warn("  media not local:", u.href);
    return u.href;
  }
  return p + (p.endsWith("/") || p.includes(".") ? "" : "/") + (u.search || "") + hash;
}

for (const slug of EL_PAGES) {
  const saved = path.join(ROOT, `_source/html/pages/page-${slug}.html`);
  if (!existsSync(saved)) {
    const res = await fetch(`${SITE}/${slug}/`, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(45000) });
    if (!res.ok) throw new Error(`fetch ${slug}: ${res.status}`);
    await fs.writeFile(saved, await res.text());
  }
  const $ = cheerio.load(await fs.readFile(saved, "utf8"));
  const ec = $(".entry-content").first();
  ec.find("style, script").remove();
  ec.find("*")
    .contents()
    .filter((_, n) => n.type === "comment")
    .remove();
  ec.find("a[href]").each((_, a) => $(a).attr("href", mapHref($(a).attr("href"))));
  ec.find("[onclick]").removeAttr("onclick");
  const jsonPath = path.join(ROOT, `content/pages/page-${slug}.json`);
  const page = JSON.parse(await fs.readFile(jsonPath, "utf8"));
  page.el = {
    elementorId: $(".elementor").first().attr("data-elementor-id"),
    bodyClass: ($("body").attr("class") ?? "").replace(/\s+/g, " ").trim(),
    html: (ec.html() ?? "").trim(),
  };
  await fs.writeFile(jsonPath, JSON.stringify(page, null, 2));
  console.log(slug, page.el.elementorId, page.el.html.length);
}
