// Markup parity check for dcg template pages (T-030, D-14): compares our rendered .dcg-wrap with the
// saved live page in _source/html/pages/ (live links mapped to our routes, wrappers/comments/whitespace
// normalised). Needs `npm run dev` on :3000. Usage: node scripts/check-dcg-parity.mjs [file-prefix ...]
// e.g. `category- page-causes` (default) or `guide-`. Exits 1 on any difference.
import fs from "node:fs";
import * as cheerio from "cheerio";
const map = (h) => { if (!h) return h; let u; try { u = new URL(h, "https://donatecrypto.co"); } catch { return h; }
  if (!/donatecrypto\.co$/.test(u.hostname) && u.hostname !== "127.0.0.1") return h;
  const p = u.pathname; if (p === "/cause/" && u.searchParams.get("id")) return `/cause/${u.searchParams.get("id")}/`;
  if (p === "/" && u.searchParams.get("cause")) return `/donate/?cause=${u.searchParams.get("cause")}`;
  if (p === "/" && u.hash === "#dcStepBrowse") return "/donate/";
  const d = p.match(/^\/\d{4}\/\d{2}\/\d{2}\/([^/]+)\/?$/); if (d) return `/donate-by-country/${d[1]}/`;
  return p + (u.search || "") + (u.hash && u.hash !== "#dcStepBrowse" ? u.hash : ""); };
const norm = ($, el) => { const c = $(el).clone(); c.find("script").remove(); c.find("[onclick]").removeAttr("onclick");
  c.find("a[href]").each((_, a) => $(a).attr("href", map($(a).attr("href"))));
  c.find(".dcg-part,.dcg-after").each((_, e) => $(e).replaceWith($(e).html()));
  return $.html(c).replace(/<!--.*?-->/g, "").replace(/\s+/g, " ").replace(/> </g, "><").replace(/&#x27;|&#039;|’/g, "'").replace(/&amp;/g, "&").trim(); };
const classes = new Map();
const prefixes = process.argv.slice(2).length ? process.argv.slice(2) : ["category-", "page-causes"];
const files = fs.readdirSync("_source/html/pages").filter((f) => prefixes.some((p) => f.startsWith(p)));
let bad = 0;
for (const f of files) {
  const live = cheerio.load(fs.readFileSync("_source/html/pages/" + f, "utf8"));
  const path = JSON.parse(fs.readFileSync("content/pages/" + f.replace(/.html$/, ".json"), "utf8")).path;
  const ours = cheerio.load(await (await fetch("http://localhost:3000" + path)).text());
  live(".dcg-body [class]").each((_, e) => live(e).attr("class").split(/\s+/).forEach((c) => classes.set(c, (classes.get(c) || new Set()).add(f.slice(9, 20)))));
  const L = norm(live, live(".dcg-wrap").first()), O = norm(ours, ours(".dcg-wrap").first());
  if (L === O) { console.log("OK  ", path); continue; }
  bad++; let i = 0; while (L[i] === O[i]) i++;
  console.log("DIFF", path, "\n  live:", L.slice(Math.max(0, i - 80), i + 120), "\n  ours:", O.slice(Math.max(0, i - 80), i + 120));
}
console.log(`${files.length - bad}/${files.length} identical`);
console.log("body classes:", [...classes.keys()].sort().join(" "));
process.exitCode = bad ? 1 : 0;
