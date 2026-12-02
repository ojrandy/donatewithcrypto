// SEO parity (T-042, QA-22, QA-24): fetches live and local HTML for a set of URLs and compares <title>,
// meta description, canonical (as the local path it should map to), robots, og:title / og:description /
// og:type and twitter:card; checks every JSON-LD block parses and has @context + @type. Also checks
// sitemap.xml (trailing slashes, includes the sample URLs) and robots.txt (disallows /admin/).
//   node scripts/check-seo.mjs [label ...]     (needs `npm run dev`; exit 1 on any mismatch)
//   ALL=1 node scripts/check-seo.mjs           every path in content/seo.json vs the local page (no live traffic;
//                                               token pages compared up to the figures)
const LIVE = "https://donatecrypto.co";
const LOCAL = process.env.LOCAL ?? "http://localhost:3000";
// [label, live path, local path]
const PAGES = [
  ["home", "/", "/"],
  ["causes", "/causes/", "/causes/"],
  ["category", "/causes/education/", "/causes/education/"],
  ["category2", "/causes/water-sanitation/", "/causes/water-sanitation/"],
  ["cause", "/cause/?id=adult-literacy-network", "/cause/adult-literacy-network/"],
  ["cause2", "/cause/?id=rural-scholars-fund", "/cause/rural-scholars-fund/"],
  ["dbc", "/donate-by-country/", "/donate-by-country/"],
  ["post", "/2023/08/21/crypto-doneren-nederland/", "/donate-by-country/crypto-doneren-nederland/"],
  ["impact", "/impact/", "/impact/"],
  ["guides", "/guides/", "/guides/"],
  ["guide", "/guides/how-to-donate-bitcoin/", "/guides/how-to-donate-bitcoin/"],
  ["guide2", "/guides/crypto-donation-tax-us/", "/guides/crypto-donation-tax-us/"],
  ["about", "/about/", "/about/"],
  ["vet", "/how-we-vet-causes/", "/how-we-vet-causes/"],
  ["editorial", "/editorial-policy/", "/editorial-policy/"],
  ["nonprofits", "/for-nonprofits/", "/for-nonprofits/"],
  ["faq", "/faq/", "/faq/"],
  ["contact", "/contact/", "/contact/"],
  ["privacy", "/privacy-policy/", "/privacy-policy/"],
  ["terms", "/terms-of-use/", "/terms-of-use/"],
];
const only = process.argv.slice(2);
const pages = PAGES.filter(([l]) => !only.length || only.includes(l));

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
const head = (html) => html.slice(0, html.indexOf("</head>") + 1 || undefined);
const meta = (h, attr, name) => {
  for (const m of h.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = m[0];
    if (new RegExp(`${attr}=["']${name}["']`, "i").test(tag)) return decode(tag.match(/content=["']([^"']*)["']/i)?.[1] ?? tag.match(/content="([^"]*)"/i)?.[1]);
  }
  return undefined;
};
const link = (h, rel) => [...h.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]).find((t) => new RegExp(`rel=["']${rel}["']`, "i").test(t))?.match(/href=["']([^"']*)["']/i)?.[1];
function info(html) {
  const h = head(html);
  return {
    title: decode(h.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]),
    description: meta(h, "name", "description"),
    canonical: link(h, "canonical"),
    robots: meta(h, "name", "robots"),
    "og:title": meta(h, "property", "og:title"),
    "og:description": meta(h, "property", "og:description"),
    "og:type": meta(h, "property", "og:type"),
    "twitter:card": meta(h, "name", "twitter:card"),
    jsonld: [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]),
  };
}
const get = (url) => fetch(url, { redirect: "follow", headers: { "user-agent": "Mozilla/5.0 (parity check)" } }).then((r) => r.text());

// Live's Yoast robots carry max-snippet/max-image-preview extras; compare the index/follow part only.
const robotsCore = (r) => (r ?? "index, follow").split(",").map((s) => s.trim()).filter((s) => /^(no)?(index|follow)$/.test(s)).sort().join(", ");

let failed = 0;
if (process.env.ALL) {
  const fs = await import("node:fs");
  const seo = JSON.parse(fs.readFileSync(new URL("../content/seo.json", import.meta.url), "utf8"));
  const entries = Object.entries(seo);
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pat = (s) => (s ? new RegExp("^" + s.split(/\{\{\w+\}\}/).map(esc).join(".+") + "$") : null);
  let n = 0;
  const queue = [...entries];
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let e; (e = queue.shift()); ) {
        const [p, v] = e;
        const O = info(await get(LOCAL + p));
        const bad = [];
        if (!pat(v.t).test(O.title ?? "")) bad.push(`title: ${O.title} ≠ ${v.t}`);
        if (v.d && !pat(v.d).test(O.description ?? "")) bad.push(`description: ${O.description} ≠ ${v.d}`);
        if ((v.ot ?? v.t) && !pat(v.ot ?? v.t).test(O["og:title"] ?? "")) bad.push(`og:title: ${O["og:title"]}`);
        if (O.canonical && new URL(O.canonical, LOCAL).pathname !== p) bad.push(`canonical: ${O.canonical}`);
        if ((v.type ?? "website") !== O["og:type"]) bad.push(`og:type: ${O["og:type"]} ≠ ${v.type ?? "website"}`);
        n++;
        if (bad.length) {
          failed++;
          console.log(`FAIL ${p}\n      ${bad.join("\n      ")}`);
        }
      }
    }),
  );
  console.log(`${failed ? "FAIL" : "OK  "} ${n} paths from content/seo.json, ${failed} differ`);
  process.exit(failed ? 1 : 0);
}
for (const [label, livePath, localPath] of pages) {
  const [L, O] = (await Promise.all([get(LIVE + livePath), get(LOCAL + localPath)])).map(info);
  const rows = [];
  for (const k of ["title", "description", "og:title", "og:description", "og:type", "twitter:card"]) if (L[k] !== O[k]) rows.push([k, L[k], O[k]]);
  const canon = O.canonical ? new URL(O.canonical, LOCAL).pathname : undefined;
  if (canon !== localPath.split("?")[0]) rows.push(["canonical", `${L.canonical} → expect ${localPath}`, O.canonical]);
  if (robotsCore(L.robots) !== robotsCore(O.robots)) rows.push(["robots", L.robots, O.robots]);
  const bad = O.jsonld.flatMap((j, i) => {
    try {
      const v = JSON.parse(j);
      const items = Array.isArray(v) ? v : v["@graph"] ? v["@graph"] : [v];
      return v["@context"] || items.every((x) => x["@context"]) ? (items.every((x) => x["@type"]) ? [] : [`#${i} item without @type`]) : [`#${i} no @context`];
    } catch (e) {
      return [`#${i} ${e.message}`];
    }
  });
  if (!O.jsonld.length) bad.push("no JSON-LD");
  if (bad.length) rows.push(["json-ld", `${L.jsonld.length} block(s)`, bad.join("; ")]);
  if (rows.length) failed++;
  console.log(`${rows.length ? "FAIL" : "OK  "} ${label.padEnd(11)} ${O.title}`);
  for (const [k, l, o] of rows) console.log(`      ${k}\n        live: ${l}\n        ours: ${o}`);
}

if (!only.length) {
  const sm = await get(`${LOCAL}/sitemap.xml`);
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  const noSlash = locs.filter((p) => !p.endsWith("/"));
  const missing = PAGES.map(([, , p]) => p.split("?")[0]).filter((p) => !locs.includes(p));
  const smOk = locs.length && !noSlash.length && !missing.length && !locs.some((p) => p.startsWith("/admin"));
  if (!smOk) failed++;
  console.log(`${smOk ? "OK  " : "FAIL"} sitemap.xml ${locs.length} URLs${noSlash.length ? ` · no trailing slash: ${noSlash.slice(0, 5).join(" ")}` : ""}${missing.length ? ` · missing: ${missing.join(" ")}` : ""}`);
  const rb = await get(`${LOCAL}/robots.txt`);
  const rbOk = /Disallow:\s*\/admin\/?/i.test(rb) && /Sitemap:/i.test(rb);
  if (!rbOk) failed++;
  console.log(`${rbOk ? "OK  " : "FAIL"} robots.txt ${rb.replace(/\s+/g, " ").trim()}`);
}
process.exitCode = failed ? 1 : 0;
