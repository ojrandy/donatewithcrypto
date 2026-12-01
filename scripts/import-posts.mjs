// T-032: import the 79 live country posts with their ORIGINAL markup, for pixel parity (D-16).
// Saves each live post to _source/html/posts/<slug>.html (fetched once; delete a file to refresh) and
// writes a `live` field into content/posts/<slug>.json:
//   { title, author, published, lang, dir, body (html of .dc-cp), prev, next, snapshot }
// The body keeps live's classes; links are mapped to our routes, uploads to local /media files, inline
// handlers dropped, and the per-post <style> for the cause trackers removed (ported once as dcct.css).
// Tracker numbers are filled in from the DB at render time (src/lib/post-trackers.ts).
// Usage: node scripts/import-posts.mjs
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";

const ROOT = path.resolve(import.meta.dirname, "..");
const SITE = "https://donatecrypto.co";
const UA = "Mozilla/5.0 (compatible; DonateCrypto-rebuild/1.0)";
const SAVE = path.join(ROOT, "_source/html/posts");
const POSTS = path.join(ROOT, "content/posts");
const MEDIA = path.join(ROOT, "public/media");
await fs.mkdir(SAVE, { recursive: true });

// Same mapping as import-content.mjs / import-dcg.mjs.
function mapHref(href) {
  if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("data:")) return href;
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

const clean = (s) => s.replace(/\s+/g, " ").trim();
let n = 0;
for (const file of (await fs.readdir(POSTS)).sort()) {
  const jsonPath = path.join(POSTS, file);
  const post = JSON.parse(await fs.readFile(jsonPath, "utf8"));
  const saved = path.join(SAVE, file.replace(/\.json$/, ".html"));
  if (!existsSync(saved)) {
    let html = null;
    for (let attempt = 1; attempt <= 3 && html === null; attempt++) {
      try {
        const res = await fetch(SITE + post.oldPath, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(45000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        html = await res.text();
      } catch (e) {
        console.warn(`  fetch error (try ${attempt}):`, post.oldPath, e.cause?.code ?? e.message);
        await new Promise((r) => setTimeout(r, 3000 * attempt));
      }
    }
    await new Promise((r) => setTimeout(r, 400)); // be gentle with the live server
    if (html === null) continue;
    await fs.writeFile(saved, html);
  }
  const $ = cheerio.load(await fs.readFile(saved, "utf8"));
  const cp = $(".entry-content > .dc-cp").first();
  if (!cp.length) {
    console.warn("  no .dc-cp:", post.oldPath);
    continue;
  }
  cp.children("style").remove();
  cp.find("script").remove();
  cp.find("[onclick]").removeAttr("onclick");
  cp.find("a[href]").each((_, a) => $(a).attr("href", mapHref($(a).attr("href"))));
  cp.find("img[src]").each((_, img) => {
    $(img).attr("src", mapHref($(img).attr("src")));
    $(img).removeAttr("srcset");
  });
  const nav = (sel) => {
    const a = $(`.post-navigation ${sel} a`).first();
    return a.length ? { href: mapHref(a.attr("href")), title: clean(a.find("p").text()) } : null;
  };
  post.live = {
    title: clean($("h1.entry-title").first().text()),
    author: clean($(".entry-meta .author-name").first().text()),
    published: clean($(".entry-meta .published").first().text()),
    lang: cp.attr("lang") ?? "en",
    dir: cp.attr("dir") ?? "ltr",
    body: (cp.html() ?? "").trim(),
    prev: nav(".nav-previous"),
    next: nav(".nav-next"),
    // the day the copy was saved = the date live printed in each tracker's "updated" stamp
    snapshot: (await fs.stat(saved)).mtime.toISOString().slice(0, 10),
  };
  await fs.writeFile(jsonPath, JSON.stringify(post, null, 2));
  n++;
}
console.log(`country posts: ${n}`);
