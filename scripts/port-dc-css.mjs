// T-011: port the live site's bespoke stylesheets (D-02) into src/styles/dc/.
// Source: _source/css/home.inline.css (regenerate with scripts/extract-source-css.mjs).
// Copies whole <style> blocks verbatim (class names and media queries untouched) and only:
//   - drops @import of Google Fonts (fonts are self-hosted via next/font, no third-party calls)
//   - maps literal font families onto the next/font CSS variables
//   - extracts embedded base64 images to public/brand/ and points url() at them
// Usage: node scripts/port-dc-css.mjs
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const src = fs.readFileSync(path.join(root, "_source/css/home.inline.css"), "utf8");
const outDir = path.join(root, "src/styles/dc");
fs.mkdirSync(outDir, { recursive: true });

function block(id, from = src) {
  const start = from.indexOf(`<style id="${id}">`);
  if (start < 0) throw new Error(`style block ${id} not found`);
  const bodyStart = from.indexOf("\n", start) + 1;
  const next = from.indexOf("/* ---- <style id=", bodyStart);
  return from.slice(bodyStart, next < 0 ? undefined : next);
}

const fonts = [
  [/(['"]?)Petrona\1(?=\s*[,;}])/g, "var(--font-petrona)"],
  [/(['"]?)Karla\1(?=\s*[,;}])/g, "var(--font-karla)"],
  [/(['"])Plus Jakarta Sans\1/g, "var(--font-jakarta)"],
  [/(['"]?)Inter\1(?=\s*[,;}])/g, "var(--font-inter)"],
];

let imgN = 0;
function transform(css, name) {
  css = css.replace(/^\s*@import url\([^)]*fonts\.googleapis[^)]*\);\s*$/gm, "");
  // only touch font-family declarations / font shorthands
  css = css.replace(/(font-family\s*:\s*)([^;}]+)/g, (m, p, v) => p + fonts.reduce((s, [re, r]) => s.replace(re, r), v));
  css = css.replace(/(font\s*:\s*)([^;}]+)/g, (m, p, v) => p + fonts.reduce((s, [re, r]) => s.replace(re, r), v));
  css = css.replace(/url\("?data:image\/(webp|png|jpeg);base64,([^")]+)"?\)/g, (m, ext, b64) => {
    const file = `dc-${name}-${++imgN}.${ext === "jpeg" ? "jpg" : ext}`;
    fs.writeFileSync(path.join(root, "public/brand", file), Buffer.from(b64, "base64"));
    return `url("/brand/${file}")`;
  });
  return css.replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

const files = {
  "header.css": ["7"],
  "dcx.css": ["dcx-cards-css"],
  "home.css": ["10"],
  "dccc.css": ["11"],
  "footer.css": ["12"],
  // Template pages (T-030+): { src, ids } takes the blocks from another saved page.
  // dc-guides-css: causes index, category hubs, guides, guides index, editorial policy (one block, same on all).
  "dcg.css": { src: "_source/css/pages/page-causes.inline.css", ids: ["dc-guides-css"] },
  // Cause detail (T-031): the dccp-* block. The page's dcx-cards-css is the same block as home's (dcx.css).
  "dccp.css": { src: "_source/css/cause-sample.inline.css", ids: ["10"] },
  // Donate-by-country index (T-032): the page's own inline <style> (no id; 10th block on the page).
  "dbc.css": { src: "_source/css/donate-by-country.inline.css", ids: ["9"] },
};

// ---------------------------------------------------------------------------------------------
// astra.css: the theme's element-level rules (normalize, body/heading/button/input defaults) that
// the dc-* markup sits on. Only selectors made of elements/attributes/pseudos are kept (no theme
// classes or ids), in live source order (main.min.css, then the inline theme CSS). Every selector
// is scoped with :where(html:has(.dch-root)) — zero added specificity, so the cascade between
// Astra and dc-* rules is the same as live, but nothing leaks into the admin dashboard.
// _source/css/astra-main.min.css = https://donatecrypto.co/wp-content/themes/astra/assets/css/minified/main.min.css?ver=4.14.0
import postcss from "postcss";

const SCOPE = ":where(html:has(.dch-root))";
// Element-only selectors, optionally under the two content wrappers the live page has around the
// homepage markup (.entry-content > .elementor). Those wrappers outrank single-class dc-* rules
// (e.g. `.entry-content p {margin-bottom:1.6em}` beats `.dcx-meta {margin:0}`), so they must come too.
const WRAPPER = /^\.(entry-content|elementor)\s+/;
// The wrappers' own rules count too (T-032): Astra's `.entry-content {word-wrap:break-word}` makes long
// words break in narrow boxes on every page that has the wrapper.
const BARE_WRAPPER = /^\.(entry-content|elementor)$/;
const keepSel = (sel) =>
  BARE_WRAPPER.test(sel.trim()) ||
  !/[.#]/.test(sel.trim().replace(WRAPPER, "").replace(/\[[^\]]*\]/g, "").replace(/:(?:not|is|where)\([^)]*\)/g, "")) &&
  !/::?-(moz|ms)-/.test(sel);
const scopeSel = (sel) => {
  sel = sel.trim();
  if (sel === ":root") return sel;
  if (/^html\b/.test(sel)) return sel.replace(/^html/, "html:has(.dch-root)");
  if (sel === "*" || /^\*[,:]/.test(sel)) return `${SCOPE} ${sel}`;
  return `${SCOPE} ${sel}`;
};
function astra(css) {
  const ast = postcss.parse(css);
  ast.walkAtRules((at) => {
    if (at.name === "charset" || at.name === "import" || at.name === "font-face" || at.name === "keyframes") at.remove();
  });
  const rules = [];
  ast.walkRules((rule) => {
    rules.push(rule);
  });
  rules.forEach((rule) => {
    if (rule.parent?.type === "atrule" && rule.parent.name === "keyframes") return;
    const sels = rule.selectors.filter(keepSel);
    if (!sels.length) return rule.remove();
    rule.walkDecls((d) => {
      if (d.prop === "font-family" || d.prop === "font")
        d.value = fonts.reduce((s, [re, r]) => s.replace(re, r), d.value);
    });
    // One rule per selector: Turbopack's Lightning CSS folds selector lists into :is(…), which takes
    // the *highest* specificity in the list and would change which Astra rule wins.
    const scoped = sels.map(scopeSel);
    rule.selectors = [scoped[0]];
    for (const sel of scoped.slice(1).reverse()) rule.after(rule.clone({ selectors: [sel] }));
  });
  ast.walkAtRules((at) => {
    if (at.nodes && at.nodes.length === 0) at.remove();
  });
  return ast.toString().replace(/\n{3,}/g, "\n\n");
}
{
  const main = fs.readFileSync(path.join(root, "_source/css/astra-main.min.css"), "utf8");
  const inline = block("astra-theme-css-inline-css") + "\n" + block("global-styles-inline-css");
  // _source/css/elementor-frontend.min.css = .../plugins/elementor/assets/css/frontend.min.css?ver=4.4.2 (loads before the theme's inline CSS live)
  const elementor = fs.readFileSync(path.join(root, "_source/css/elementor-frontend.min.css"), "utf8");
  const out = astra(main) + "\n" + astra(elementor) + "\n" + astra(inline);
  fs.writeFileSync(
    path.join(outDir, "astra.css"),
    `/* Astra theme element-level rules, filtered and scoped by scripts/port-dc-css.mjs. Don't hand-edit. */\n${out}`,
  );
  console.log("astra.css", out.length);
}

for (const [file, spec] of Object.entries(files)) {
  const name = file.replace(".css", "");
  const { src: from = "_source/css/home.inline.css", ids } = Array.isArray(spec) ? { ids: spec } : spec;
  const text = fs.readFileSync(path.join(root, from), "utf8");
  const body = ids.map((id) => transform(block(id, text), name)).join("\n");
  const header = `/* Ported verbatim from the live site (${from}, <style id="${ids.join(", ")}">) by scripts/port-dc-css.mjs.\n   Don't hand-edit rules that exist live; put parity fixes in src/styles/dc/overrides.css. */\n`;
  fs.writeFileSync(path.join(outDir, file), header + body);
  console.log(file, body.length);
}

// ---------------------------------------------------------------------------------------------
// wp-layout.css (T-030, D-14): WordPress core block-layout rules from global-styles-inline-css
// (.is-layout-flow / -constrained / -flex / -grid and the block-gap spacing). They're class rules, so
// astra.css skips them, but imported page bodies (dcg template) use wp-block-group/details with these
// classes. Copied verbatim and unscoped (nothing else uses these classes); load right after astra.css.
{
  const g = block("global-styles-inline-css");
  const keep = [];
  postcss.parse(g).walkRules((r) => {
    if (r.parent.type !== "root") return;
    if (/is-layout-/.test(r.selector)) keep.push(r.toString());
  });
  fs.writeFileSync(
    path.join(outDir, "wp-layout.css"),
    `/* WordPress block-layout rules from live <style id="global-styles-inline-css">, by scripts/port-dc-css.mjs. Don't hand-edit. */\n${keep.join("\n")}\n`,
  );
  console.log("wp-layout.css", keep.length, "rules");
}
