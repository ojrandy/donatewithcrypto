// QA-23: every legacy URL pattern + all cause aliases redirect to the right place. Usage: node scripts/check-redirects.mjs [base]
import { readFileSync } from "node:fs";
const base = process.argv[2] ?? "http://localhost:3000";
const aliases = JSON.parse(readFileSync(new URL("../content/aliases.json", import.meta.url), "utf8"));
const cases = [
  ["/cause/?id=abc", "/cause/abc/?id=abc", [301, 308]],
  ["/?cause=abc", "/donate/?cause=abc", [301, 308]],
  ["/2020/05/12/some-post/", "/donate-by-country/some-post/", [301, 308]],
  ["/my-donations/", "/track/", [301, 308]],
  ["/feed/", "/guides/", [301, 308]],
  ["/wp-admin/", "/admin/", [302, 307]],
  ["/wp-admin/x/y/", "/admin/", [302, 307]],
  ["/wp-login.php", "/admin/", [302, 307]],
  ["/cause/", "/causes/", [301, 308]],
  ["/category/donate-by-country/", "/donate-by-country/", [301, 308]],
  ["/category/whatever/", "/", [301, 308]],
  ["/author/someone/", "/about/", [301, 308]],
  ["/sitemap_index.xml", "/sitemap.xml", [301, 308]],
  ["/page-sitemap.xml", "/sitemap.xml", [301, 308]],
  ["/post-sitemap.xml", "/sitemap.xml", [301, 308]],
  ["/category-sitemap.xml", "/sitemap.xml", [301, 308]],
  ["/author-sitemap.xml", "/sitemap.xml", [301, 308]],
  ...Object.entries(aliases).map(([f, t]) => [`/cause/${f}/`, `/cause/${t}/`, [301, 308]]),
];
let bad = 0;
for (const [from, to, codes] of cases) {
  const r = await fetch(base + from, { redirect: "manual" });
  const loc = r.headers.get("location") ?? "";
  const path = loc.replace(/^https?:\/\/[^/]+/, "");
  if (!codes.includes(r.status) || path !== to) { bad++; console.log(`FAIL ${from} -> ${r.status} ${loc} (want ${to})`); }
}
console.log(`${cases.length - bad}/${cases.length} redirects OK`);
process.exit(bad ? 1 : 0);
