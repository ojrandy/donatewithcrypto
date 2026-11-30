/**
 * Pulls the live site's CSS out of the saved pages in _source/html/ so the rebuild can match it
 * pixel for pixel. Writes _source/css/<page>.inline.css (inline <style> blocks) and lists the
 * external stylesheets each page loaded. Run: node scripts/extract-source-css.mjs
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { load } from "cheerio";

mkdirSync("_source/css", { recursive: true });
for (const p of ["home", "impact", "donate-by-country", "cause-sample"]) {
  const file = `_source/html/${p}.html`;
  if (!existsSync(file)) continue;
  const $ = load(readFileSync(file, "utf8"));
  const blocks = $("style")
    .map((i, el) => `/* ---- <style id="${$(el).attr("id") || i}"> ---- */\n${$(el).html()}`)
    .get();
  const links = $('link[rel="stylesheet"]').map((_, el) => $(el).attr("href")).get();
  const header = `/* Extracted from ${file}. External stylesheets on that page:\n${links.map((l) => " *  " + l).join("\n")}\n */\n\n`;
  writeFileSync(`_source/css/${p}.inline.css`, header + blocks.join("\n\n"));
  console.log(`${p}: ${blocks.length} <style> blocks`);
}
