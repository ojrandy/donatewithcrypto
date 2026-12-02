// Markup parity check (QA-16): compares our rendered template markup with the saved live pages
// (live links mapped to our routes; wrappers, comments, whitespace and entities normalised).
// Needs `npm run dev` on :3000. Exits 1 on any difference.
//   node scripts/check-parity.mjs dcg [file-prefix ...]   .dcg-wrap vs _source/html/pages/  (T-030, D-14)
//                                                          default prefixes: category- page-causes
//   node scripts/check-parity.mjs cause [slug ...]         .dccp-wrap vs _source/html/causes/ (T-031, D-15)
//   node scripts/check-parity.mjs post [slug ...]          .dc-cp vs _source/html/posts/ (T-032, D-16)
//   node scripts/check-parity.mjs el [slug ...]            .entry-content vs _source/html/pages/page-*.html (T-035, D-19)
//   node scripts/check-parity.mjs impact                  .dci-wrap vs _source/html/impact.html (T-033, D-17)
//   node scripts/check-parity.mjs dbc                      .dbc-wrap vs _source/html/donate-by-country.html (T-032, D-16)
// `cause` masks only the documented allowed differences: image URLs (local /media), the share URL,
// the save-for-later slot (Q-01/D-03), the "Live · updated" date and DB money/count figures (D-05).
import fs from "node:fs";
import * as cheerio from "cheerio";

const BASE = process.env.LOCAL ?? "http://localhost:3000";
const map = (h) => {
  if (!h) return h;
  let u;
  try {
    u = new URL(h, "https://donatecrypto.co");
  } catch {
    return h;
  }
  if (!/donatecrypto\.co$/.test(u.hostname) && u.hostname !== "127.0.0.1") return h;
  const p = u.pathname;
  if (p === "/cause/" && u.searchParams.get("id")) return `/cause/${u.searchParams.get("id")}/`;
  if (p === "/" && u.searchParams.get("cause")) return `/donate/?cause=${u.searchParams.get("cause")}`;
  if (p === "/" && u.hash === "#dcStepBrowse") return "/donate/";
  if (p.startsWith("/my-donations")) return "/track/";
  const d = p.match(/^\/\d{4}\/\d{2}\/\d{2}\/([^/]+)\/?$/);
  if (d) return `/donate-by-country/${d[1]}/` + (u.hash && u.hash !== "#dcStepBrowse" ? u.hash : "");
  return p + (u.search || "") + (u.hash && u.hash !== "#dcStepBrowse" ? u.hash : "");
};

const SETS = {
  dcg: {
    dir: "_source/html/pages",
    sel: ".dcg-wrap",
    files: (args) => {
      const prefixes = args.length ? args : ["category-", "page-causes"];
      return fs.readdirSync("_source/html/pages").filter((f) => prefixes.some((p) => f.startsWith(p)));
    },
    path: (f) => JSON.parse(fs.readFileSync("content/pages/" + f.replace(/\.html$/, ".json"), "utf8")).path,
  },
  dbc: {
    dir: "_source/html",
    sel: ".dbc-wrap",
    files: () => ["donate-by-country.html"],
    path: () => "/donate-by-country/",
    mask: ($, c) => {
      c.find("#dbcCount").text("COUNT"); // live fills it by script after load
      c.find("#dbcEmpty").removeAttr("style");
      c.find("#dbcSearch").removeAttr("value");
      // D-16: live sorts two causes in these cards by a category they no longer have; compare their
      // causes as a set (sorted by name) instead of in order.
      for (const id of ["belarus", "palestine"]) {
        const card = c.find(`#${id}`);
        card.removeAttr("data-search");
        const cats = card.find(".dbc-cats");
        cats.text(cats.text().split(" · ").sort().join(" · "));
        const ul = card.find(".dbc-causes");
        const items = ul.children("li").toArray().sort((x, y) => $(x).text().localeCompare($(y).text()));
        ul.empty().append(items);
      } // React renders the controlled input's empty value
      // Money and donor figures come from the DB (D-05).
      c.find(".dbc-stat b, .dbc-nums b, .dbc-cause-raised").each((_, e) => {
        $(e).text($(e).text().replace(/\$[\d,]+/g, "$#").replace(/· [\d,]+ donors/, "· # donors"));
      });
    },
  },
  post: {
    dir: "_source/html/posts",
    sel: ".entry-content > .dc-cp",
    files: (args) => (args.length ? args.map((s) => `${s}.html`) : fs.readdirSync("_source/html/posts")),
    path: (f) => `/donate-by-country/${f.replace(/.html$/, "")}/`,
    mask: ($, c) => {
      c.children("style").remove(); // live inlines the tracker CSS in every post (ours: post.css)
      c.find("img").each((_, i) => $(i).removeAttr("src").removeAttr("srcset").removeAttr("sizes"));
      // Tracker figures come from the DB (D-05); the "updated" stamp follows D-15.
      c.find("[data-dc-cause],[data-dc-donors],[data-dc-year],[data-dc-goal]").text("#");
      c.find("[data-dc-fill]").removeAttr("style");
      c.find(".dcct-track").removeAttr("aria-label");
      c.find(".dcct-live").text("LIVE");
    },
  },
  impact: {
    dir: "_source/html",
    sel: ".dci-wrap",
    files: () => ["impact.html"],
    path: () => "/impact/",
    mask: ($, c) => {
      c.find("script").remove();
      // live tags its figures for its own polling script; inert markup (D-17)
      c.find("*").each((_, e) => {
        for (const k of Object.keys(e.attribs ?? {})) if (k.startsWith("data-dc-")) $(e).removeAttr(k);
      });
      c.find(".dci-links a").first().removeAttr("href"); // report PDF: local /media copy
      // per-cause bars: live serves whole % and its script then sets one decimal, which we render (D-17)
      c.find(".dci-cause .dci-mini i").removeAttr("style");
    },
  },
  el: {
    dir: "_source/html/pages",
    sel: ".entry-content",
    files: (args) =>
      (args.length
        ? args
        : ["about", "how-we-vet-causes", "for-nonprofits", "faq", "contact", "privacy-policy", "terms-of-use", "cookie-policy", "accessibility"]
      ).map((x) => `page-${x}.html`),
    path: (f) => `/${f.replace(/^page-|\.html$/g, "")}/`,
    mask: ($, c) => {
      c.find("style, script").remove(); // ported to el-*.css / el-behaviors.tsx
      c.find("[data-dc-live]").text("#"); // About's figures come from the DB (D-05, D-19)
    },
  },
  cause: {
    dir: "_source/html/causes",
    sel: ".dccp-wrap",
    files: (args) => (args.length ? args.map((s) => `${s}.html`) : fs.readdirSync("_source/html/causes")),
    path: (f) => `/cause/${f.replace(/\.html$/, "")}/`,
    mask: ($, c) => {
      c.find("img").each((_, i) => {
        for (const a of ["src", "srcset", "sizes", "class"]) if (a !== "class" || !$(i).hasClass("dcx-photo")) $(i).removeAttr(a);
        // .dccp-guide img is sized by CSS (132x92, 16:9 on phones); live's attributes follow each photo.
        if (!$(i).hasClass("dcx-photo")) $(i).removeAttr("width").removeAttr("height");
      });
      c.find("#dccpShareUrl").removeAttr("value");
      c.find(".dccp-save-login").text("SAVE-SLOT");
      c.find(".dcx-live").text("LIVE");
      // Totals, donors, goal % and country distributed come from the DB (D-05).
      c.find(".dcx-panel b, .dcx-track, .dcx-track i, .dccp-country-sub").each((_, e) => {
        $(e).removeAttr("style").removeAttr("aria-label");
        if (!$(e).is(".dccp-country-sub")) $(e).text("#");
      });
      c.find(".dccp-country-sub").each((_, e) => $(e).text($(e).text().replace(/\$[\d,]+/g, "$#")));
      c.find("[data-dc-cause],[data-dc-year],[data-dc-goal],[data-dc-donors],[data-dc-pct],[data-dc-fill]").each((_, e) => {
        for (const a of Object.keys(e.attribs)) if (a.startsWith("data-dc-")) $(e).removeAttr(a);
      });
    },
  },
};

const norm = ($, el, mask) => {
  const c = $(el).clone();
  c.find("script").remove();
  c.find("[onclick]").removeAttr("onclick");
  c.find("a[href]").each((_, a) => $(a).attr("href", map($(a).attr("href"))));
  c.find(".dcg-part,.dcg-after").each((_, e) => $(e).replaceWith($(e).html()));
  mask?.($, c);
  // Attribute order and style-string formatting differ between WordPress and React output.
  c.find("*").addBack().each((_, e) => {
    if (!e.attribs) return;
    if (e.attribs.class) e.attribs.class = e.attribs.class.replace(/s+/g, " ").trim();
    if (e.attribs.style) e.attribs.style = e.attribs.style.split(";").map((d) => d.trim().replace(/\s*:\s*/, ":")).filter(Boolean).join(";");
    e.attribs = Object.fromEntries(Object.entries(e.attribs).sort(([a], [b]) => a.localeCompare(b)));
  });
  return $.html(c)
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\s+/g, " ")
    .replace(/> </g, "><")
    .replace(/ (readonly|readOnly)(="")?/g, " readonly")
    .replace(/&#x27;|&#039;|’/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/support@donatecrypto\.co/g, "info@donatewithcrypto.co") // D-24: the contact address moved with the domain
    .replace(/DonateCrypto/g, "DonatewithCrypto") // D-25: brand name
    .replace(/(?<![\w./@-])donatecrypto\.co/g, "donatewithcrypto.co")
    .trim();
};

const [setName = "dcg", ...args] = process.argv.slice(2);
const set = SETS[setName];
if (!set) throw new Error(`unknown set ${setName}; use ${Object.keys(SETS).join(" | ")}`);
const files = set.files(args);
const classes = new Map();
let bad = 0;
for (const f of files) {
  const live = cheerio.load(fs.readFileSync(`${set.dir}/${f}`, "utf8"));
  const path = set.path(f);
  const ours = cheerio.load(await (await fetch(BASE + path)).text());
  live(`${set.sel} [class]`).each((_, e) => live(e).attr("class").split(/\s+/).forEach((c) => classes.set(c, 1)));
  const L = norm(live, live(set.sel).first(), set.mask);
  const O = norm(ours, ours(set.sel).first(), set.mask);
  if (L === O) {
    if (files.length <= 30) console.log("OK  ", path);
    continue;
  }
  bad++;
  let i = 0;
  while (L[i] === O[i]) i++;
  console.log("DIFF", path, "\n  live:", L.slice(Math.max(0, i - 80), i + 120), "\n  ours:", O.slice(Math.max(0, i - 80), i + 120));
}
console.log(`${files.length - bad}/${files.length} identical`);
if (setName === "dcg") console.log("classes:", [...classes.keys()].sort().join(" "));
process.exitCode = bad ? 1 : 0;
