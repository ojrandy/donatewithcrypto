// T-031: the "Source: …" line live shows under the description on 23 cause pages (.dccp-source).
// It was never part of the cause import, so it's copied from the saved live pages into
// content/cause-sources.json ({ slug: text }). Usage: node scripts/import-cause-sources.mjs
import fs from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";

const root = path.resolve(import.meta.dirname, "..");
const dir = path.join(root, "_source/html/causes");
const out = {};
for (const f of fs.readdirSync(dir).sort()) {
  const $ = cheerio.load(fs.readFileSync(path.join(dir, f), "utf8"));
  const text = $(".dccp-source").first().text().trim();
  if (text) out[f.replace(/\.html$/, "")] = text;
}
fs.writeFileSync(
  path.join(root, "content/cause-sources.json"),
  JSON.stringify({ note: "Source lines shown under a cause's description (live .dccp-source). Copied from the live site.", sources: out }, null, 2),
);
console.log(`cause sources: ${Object.keys(out).length}`);
