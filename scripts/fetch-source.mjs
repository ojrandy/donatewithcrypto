// Downloads the live donatecrypto.co pages that are rendered server-side
// (cause detail pages, country index, homepage) into _source/html for parsing.
// Re-runnable: skips files already downloaded unless --force is passed.
import fs from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "_source", "html");
const BASE = "https://donatecrypto.co";
const UA = "Mozilla/5.0 (site migration)";
const force = process.argv.includes("--force");

async function get(url, file) {
  const dest = path.join(OUT, file);
  if (!force) {
    try {
      await fs.access(dest);
      return "cached";
    } catch {}
  }
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    if (res.ok) {
      await fs.mkdir(path.dirname(dest), { recursive: true });
      await fs.writeFile(dest, await res.text());
      return "ok";
    }
    await new Promise((r) => setTimeout(r, 1500 * attempt));
    if (attempt === 3) throw new Error(`${res.status} ${url}`);
  }
}

async function pool(items, size, fn) {
  let i = 0, done = 0;
  const failures = [];
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (i < items.length) {
        const item = items[i++];
        try {
          await fn(item);
        } catch (e) {
          failures.push(String(e.message));
        }
        if (++done % 25 === 0) console.log(`  ${done}/${items.length}`);
      }
    }),
  );
  return failures;
}

const slugs = JSON.parse(await fs.readFile(path.join(ROOT, "_source", "cause-slugs.json"), "utf8"));

console.log("Fetching index pages…");
await get(`${BASE}/`, "home.html");
await get(`${BASE}/donate-by-country/`, "donate-by-country.html");
await get(`${BASE}/impact/`, "impact.html");

const live = await fetch(`${BASE}/wp-json/dc/v1/live`, { headers: { "User-Agent": UA } });
await fs.writeFile(path.join(ROOT, "_source", "live.json"), await live.text());

console.log(`Fetching ${slugs.length} cause pages…`);
const failures = await pool(slugs, 4, (slug) => get(`${BASE}/cause/?id=${slug}`, `causes/${slug}.html`));
console.log(failures.length ? `Failures:\n${failures.join("\n")}` : "All cause pages fetched.");
