// Brand name (D-25): "DonatewithCrypto", domain donatewithcrypto.co. The live site, and so the importers
// (import-*.mjs) and the saved copies in _source/, say "DonateCrypto". Run this after any importer to put
// the new name back into content/. Idempotent. Phrases like "Donate Crypto to Charity" are not the brand and
// stay; remote upload URLs (https://donatecrypto.co/wp-content/…) stay, they point at the old host's files.
//   node scripts/rebrand.mjs [dir ...]      default: content src
import fs from "node:fs";
import path from "node:path";

const roots = process.argv.slice(2);
const dirs = roots.length ? roots : ["content", "src"];
const SKIP = /node_modules|\.next/;
const EXT = /\.(json|tsx?|css|mjs|md)$/;
let files = 0, changed = 0;
function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (SKIP.test(p)) continue;
    if (e.isDirectory()) walk(p);
    else if (EXT.test(e.name)) fix(p);
  }
}
function fix(p) {
  files++;
  const s = fs.readFileSync(p, "utf8");
  const n = s
    .replaceAll("DonateCrypto", "DonatewithCrypto")
    // the bare domain in running text, but not inside a URL (preceded by "/", "." or a word character)
    .replace(/(?<![\w./@-])donatecrypto\.co/g, "donatewithcrypto.co");
  if (n !== s) {
    fs.writeFileSync(p, n);
    changed++;
  }
}
for (const d of dirs) walk(path.resolve(import.meta.dirname, "..", d));
console.log(`rebrand: ${changed} of ${files} files changed`);
