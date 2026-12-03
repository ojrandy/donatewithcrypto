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
  // Impact (T-033): the page's own inline <style> (no id).
  "dci.css": { src: "_source/css/impact.inline.css", ids: ["9"] },
};

// ---------------------------------------------------------------------------------------------
// astra.css: the theme's element-level rules (normalize, body/heading/button/input defaults) that
// the dc-* markup sits on. Only selectors made of elements/attributes/pseudos are kept (no theme
// classes or ids), in live source order (main.min.css, then the inline theme CSS). Every selector
// is scoped with :where(html:has(> body > .dch-root)) — zero added specificity, so the cascade between
// Astra and dc-* rules is the same as live, but nothing leaks into the admin dashboard.
// _source/css/astra-main.min.css = https://donatecrypto.co/wp-content/themes/astra/assets/css/minified/main.min.css?ver=4.14.0
import postcss from "postcss";
import * as cheerio from "cheerio";

const SCOPE = ":where(html:has(> body > .dch-root))";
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
  if (/^html\b/.test(sel)) return sel.replace(/^html/, "html:has(> body > .dch-root)");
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

// ---------------------------------------------------------------------------------------------
// portMatched: keep the class rules of `sheets` whose selectors match an element in the saved live
// pages `docs`, scoped to a wrapper (`shell`) that the page renders with live's <body> classes. A
// selector whose leading compound matches <body> is re-anchored on the wrapper at the same specificity
// (`.ast-separate-container .x` → `:where(.shell).ast-separate-container .x`); every other selector is
// scoped `:where(.shell) sel`. Element-only selectors are skipped (astra.css has them). Returns CSS chunks.
const PSEUDO = /::?(?:-[\w-]+|before|after|placeholder|marker|selection|first-letter|first-line|hover|focus-visible|focus-within|focus|active|visited|link|target|checked|disabled|enabled|placeholder-shown)(?![\w-])/g;
function portMatched({ docs, sheets, shell }) {
  const ref = docs[0];
  const matches = (sel) => {
    const probe = sel.replace(PSEUDO, "").trim() || "*";
    return docs.some(($) => {
      try {
        return $(probe).length > 0;
      } catch {
        return false;
      }
    });
  };
  // Split off the first compound selector (up to the first top-level combinator).
  const firstCompound = (sel) => {
    let depth = 0;
    for (let i = 0; i < sel.length; i++) {
      const ch = sel[i];
      if (ch === "(" || ch === "[") depth++;
      else if (ch === ")" || ch === "]") depth--;
      else if (depth === 0 && /[\s>+~]/.test(ch)) return [sel.slice(0, i), sel.slice(i)];
    }
    return [sel, ""];
  };
  const onBody = (compound) => {
    const probe = compound.replace(PSEUDO, "") || "*";
    try {
      return ref("body").is(probe) && probe !== "*";
    } catch {
      return false;
    }
  };
  const SHELL = `:where(.${shell})`;
  const rescope = (sel) => {
    sel = sel.trim();
    if (/^(html|:root)\b/.test(sel)) return null; // html/:root rules are element-level (astra.css) or variables
    const [first, rest] = firstCompound(sel);
    if (onBody(first)) return SHELL + first.replace(/^body/, "") + rest;
    return `${SHELL} ${sel}`;
  };
  let kept = 0;
  const out = [];
  for (const [label, css] of sheets) {
    const ast = postcss.parse(css);
    ast.walkAtRules((at) => {
      if (["charset", "import", "font-face", "keyframes", "-webkit-keyframes"].includes(at.name)) at.remove();
    });
    ast.walkRules((rule) => {
      if (rule.parent.type === "atrule" && /keyframes/.test(rule.parent.name)) return;
      const sels = rule.selectors.filter((s) => !/::?-(moz|ms)-/.test(s) && !keepSel(s) && matches(s)).map(rescope).filter(Boolean);
      if (!sels.length) {
        rule.remove();
        return;
      }
      // one rule per selector (Lightning CSS would fold a list into :is() and change specificity)
      for (const s of sels.slice(1)) rule.cloneBefore({ selector: s });
      rule.selector = sels[0];
      kept += sels.length;
    });
    ast.walkAtRules((at) => {
      if (at.nodes && at.nodes.length === 0) at.remove();
    });
    out.push(`/* ${label} */\n${ast.toString().replace(/\n{3,}/g, "\n\n").trim()}`);
  }
  return { out, kept, SHELL, ref };
}

// ---------------------------------------------------------------------------------------------
// Country posts (T-032, D-16). Live posts use Astra's standard single-post layout, so their look
// depends on Astra/WordPress *class* rules (boxed "separate container", entry header and meta, post
// navigation, buttons, groups). astra.css only carries element rules, so:
//   post.css        live's three post blocks verbatim (dc-country-post-css, dc-cover-css, the trackers)
//   post-astra.css  every Astra main / Astra inline / block-library / global-styles rule whose selector
//                   matches an element in the saved live posts. The page renders live's body classes on
//                   a wrapper (.dcp-shell), so a selector's leading `body…` compound is re-anchored there:
//                   `.ast-separate-container .x` → `:where(.dcp-shell).ast-separate-container .x`
//                   (same specificity). Every other selector is scoped `:where(.dcp-shell) sel`.
{
  const POSTS = ["donner-cryptomonnaies-france", "donate-crypto-afghanistan", "donate-crypto-us-charities"];
  const docs = POSTS.map((p) => cheerio.load(fs.readFileSync(path.join(root, `_source/html/posts/${p}.html`), "utf8")));
  const ref = docs[0];

  const outline = `:root :where(.wp-block-button[class*="is-style-outline--"] .wp-block-button__link){background: transparent none;border-color: currentColor;border-width: 2px;border-style: solid;color: currentColor;padding-top: 0.667em;padding-right: 1.33em;padding-bottom: 0.667em;padding-left: 1.33em;}`;
  const blocks = [
    ["dc-country-post-css", ref("#dc-country-post-css").html()],
    ["dc-cover-css", ref("#dc-cover-css").html()],
    ["dc-cp > style (cause trackers)", ref(".dc-cp > style").first().html()],
  ];
  fs.writeFileSync(
    path.join(outDir, "post.css"),
    `/* Ported verbatim from the live country posts (_source/html/posts/*.html: ${blocks.map((b) => b[0]).join(", ")}) by scripts/port-dc-css.mjs.\n` +
      `   Don't hand-edit; put parity fixes in src/styles/dc/overrides.css. */\n` +
      blocks.map(([name, css]) => `/* ${name} */\n` + transform(css, "post")).join("\n") +
      `/* block-style-variation-styles-inline-css: live repeats this rule per button (is-style-outline--1, --2…) */\n${outline}\n`,
  );
  console.log("post.css", blocks.map((b) => b[1].length).join("+"));

  // Live <head> order: Astra main → Astra inline → block-library → global styles.
  const sheets = [
    ["astra main", fs.readFileSync(path.join(root, "_source/css/astra-main.min.css"), "utf8")],
    ["astra inline", ref("#astra-theme-css-inline-css").html()],
    ["block-library", fs.readFileSync(path.join(root, "_source/css/wp-block-library.min.css"), "utf8")],
    ["global styles", ref("#global-styles-inline-css").html()],
  ];
  const { out, kept, SHELL } = portMatched({ docs, sheets, shell: "dcp-shell" });

  // Element-level and :root rules that only the post pages' Astra inline CSS has (astra.css is built from
  // the homepage's): two post variables and a code/kbd rule. Scoped to the shell.
  const homeInline = block("astra-theme-css-inline-css");
  const sig = (r) => (r.parent.type === "atrule" ? `@${r.parent.params}` : "") + r.selector + "{" + r.nodes.map(String).join(";") + "}";
  const homeSigs = new Set();
  postcss.parse(homeInline).walkRules((r) => homeSigs.add(sig(r)));
  const extra = [];
  postcss.parse(ref("#astra-theme-css-inline-css").html()).walkRules((r) => {
    if (r.parent.type !== "root" || homeSigs.has(sig(r))) return;
    if (!r.selectors.every((x) => x === ":root" || keepSel(x))) return;
    const sels = r.selectors.map((x) => (x === ":root" ? ".dcp-shell" : `${SHELL} ${x.trim()}`));
    extra.push(`${sels.join(",")}{${r.nodes.map(String).join(";")}}`);
  });
  out.push("/* post-only Astra inline rules */\n" + extra.join("\n"));

  fs.writeFileSync(
    path.join(outDir, "post-astra.css"),
    `/* Astra + WordPress class rules that apply to the live country posts, matched against _source/html/posts/*.html and scoped to .dcp-shell by scripts/port-dc-css.mjs. Don't hand-edit. */\n${out.join("\n")}\n`,
  );
  console.log("post-astra.css", kept, "selectors");
}

// ---------------------------------------------------------------------------------------------
// Elementor pages (T-035, D-19): about, how-we-vet, for-nonprofits, faq, contact and the four legal
// pages are each one Elementor container holding an HTML widget: a `.dcX-root` block + its own <style>.
//   el-<slug>.css        that page's <style>, verbatim
//   elementor-pages.css  Astra / WordPress / Elementor class rules matching these saved pages, scoped
//                        to .dce-shell (the wrapper that carries live's <body> classes), plus the
//                        element and :root rules only these pages' Astra inline CSS has
{
  const scopeAll = (css, cls) => {
    const ast = postcss.parse(css);
    ast.walkRules((r) => {
      if (r.parent.type === "atrule" && /keyframes/.test(r.parent.name)) return;
      const sels = r.selectors.map((x) => (/^(html|body|:root)\b/.test(x.trim()) ? x : `:where(.${cls}) ${x.trim()}`));
      // one rule per selector: Lightning CSS folds a shared-prefix list into :is(), which takes the
      // highest specificity in the list (D-09)
      for (const x of sels.slice(1)) r.cloneBefore({ selector: x });
      r.selector = sels[0];
    });
    return ast.toString();
  };
  const PAGES = ["about", "how-we-vet-causes", "for-nonprofits", "faq", "contact", "privacy-policy", "terms-of-use", "cookie-policy", "accessibility"];
  const docs = PAGES.map((p) => cheerio.load(fs.readFileSync(path.join(root, `_source/html/pages/page-${p}.html`), "utf8")));
  PAGES.forEach((p, i) => {
    const css = docs[i](".entry-content style").first().html();
    fs.writeFileSync(
      path.join(outDir, `el-${p}.css`),
      `/* Ported from the live /${p}/ page (its Elementor HTML widget's <style>) by scripts/port-dc-css.mjs: rules verbatim,\n` +
        `   each selector scoped :where(.el-${p}) (no added specificity) so it can't leak into other pages after\n` +
        `   client-side navigation (D-19). Don't hand-edit; put parity fixes in src/styles/dc/overrides.css. */\n` +
        scopeAll(transform(css, `el-${p}`), `el-${p}`),
    );
  });
  const ref = docs[0];
  const el = (f) => fs.readFileSync(path.join(root, "_source/css/elementor", f), "utf8");
  const locals = fs.readdirSync(path.join(root, "_source/css/elementor")).filter((f) => /^local-\d+-frontend-desktop\.css$/.test(f)).sort();
  // Live <head> order: Astra main → Astra inline → global styles → Elementor frontend → its inline →
  // kit (post-22) → base-desktop → the page's local-<id> → base-mobile.
  const sheets = [
    ["astra main", fs.readFileSync(path.join(root, "_source/css/astra-main.min.css"), "utf8")],
    ["astra inline", ref("#astra-theme-css-inline-css").html()],
    ["global styles", ref("#global-styles-inline-css").html()],
    ["elementor frontend", fs.readFileSync(path.join(root, "_source/css/elementor-frontend.min.css"), "utf8")],
    ["elementor frontend inline", ref("#elementor-frontend-inline-css").html()],
    ["elementor kit (post-22)", el("post-22.css")],
    ["elementor base-desktop", el("base-desktop.css")],
    ...locals.map((f) => [`elementor ${f}`, el(f)]),
    ["elementor base-mobile", el("base-mobile.css")],
  ];
  const { out, kept, SHELL } = portMatched({ docs, sheets, shell: "dce-shell" });
  const homeInline = block("astra-theme-css-inline-css");
  const sig = (r) => (r.parent.type === "atrule" ? `@${r.parent.params}` : "") + r.selector + "{" + r.nodes.map(String).join(";") + "}";
  const homeSigs = new Set();
  postcss.parse(homeInline).walkRules((r) => homeSigs.add(sig(r)));
  const extra = [];
  postcss.parse(ref("#astra-theme-css-inline-css").html()).walkRules((r) => {
    if (r.parent.type !== "root" || homeSigs.has(sig(r))) return;
    if (!r.selectors.every((x) => x === ":root" || keepSel(x))) return;
    const sels = r.selectors.map((x) => (x === ":root" ? ".dce-shell" : `${SHELL} ${x.trim()}`));
    extra.push(`${sels.join(",")}{${r.nodes.map(String).join(";")}}`);
  });
  out.push("/* Elementor-page-only Astra inline rules */\n" + extra.join("\n"));
  fs.writeFileSync(
    path.join(outDir, "elementor-pages.css"),
    `/* Astra + WordPress + Elementor class rules that apply to the live Elementor pages, matched against _source/html/pages/page-*.html and scoped to .dce-shell by scripts/port-dc-css.mjs. Don't hand-edit. */\n${out.join("\n")}\n`,
  );
  console.log("elementor-pages.css", kept, "selectors;", PAGES.length, "el-*.css");
}

// ---------------------------------------------------------------------------------------------
// 404 (T-036, D-20): live serves Astra's stock 404 (separate container, page title, search form).
// error-404.css = the Astra / global-styles class rules matching the saved live 404, scoped to
// .d404-shell (the wrapper with live's error404 <body> classes).
{
  const docs = [cheerio.load(fs.readFileSync(path.join(root, "_source/html/pages/page-404.html"), "utf8"))];
  const ref = docs[0];
  const sheets = [
    ["astra main", fs.readFileSync(path.join(root, "_source/css/astra-main.min.css"), "utf8")],
    ["astra inline", ref("#astra-theme-css-inline-css").html()],
    ["global styles", ref("#global-styles-inline-css").html()],
  ];
  const { out, kept } = portMatched({ docs, sheets, shell: "d404-shell" });
  fs.writeFileSync(
    path.join(outDir, "error-404.css"),
    `/* Astra + WordPress class rules that apply to the live 404, matched against _source/html/pages/page-404.html and scoped to .d404-shell by scripts/port-dc-css.mjs. Don't hand-edit. */\n${out.join("\n")}\n`,
  );
  console.log("error-404.css", kept, "selectors");
}
