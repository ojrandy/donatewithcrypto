# 09 · Decisions & log

> **Docs:** [01 Brief](01-PROJECT-BRIEF.md) · [02 Architecture](02-ARCHITECTURE.md) · [03 UI parity](03-UI-PARITY-SPEC.md) · [04 Data](04-DATA-MODEL.md) · [05 Flows](05-FEATURES-AND-FLOWS.md) · [06 Tracker](06-PROJECT-TRACKER.md) · [07 QA](07-TESTING-AND-QA.md) · [08 Deploy](08-DEPLOYMENT.md) · **09 Decisions** · [CLAUDE.md](../CLAUDE.md)
>
> Read the latest **session log** entry at the start of every session. Decisions here are settled; don't re-open them unless the user does. Open questions have a **default**: if the user hasn't answered, build the default and keep going.

## Decisions

### D-01
**Visual parity with the live site replaces the rebrand.** (2026-11-30, user)
The user's first brief was "same content, rebranded design", and the baseline was built that way. The user then asked that the site "look exactly the same" as donatecrypto.co, verified in the browser.
→ The live site is the visual spec ([03](03-UI-PARITY-SPEC.md)). Logic, data and dashboard stay as built.

### D-02
**Port the live `dc-*` CSS instead of re-deriving it in Tailwind.** (2026-11-30)
The live pages' bespoke styling is hand-written CSS with stable `dc-*` class names, saved in `_source/css/`. Reusing those rules and class names is the fastest path to pixel parity and makes probe diffs straightforward. Tailwind stays for layout glue and the admin dashboard. Drop Astra/Elementor framework CSS; copy only the rules the markup needs.

### D-03
**No donor accounts; `/track/` replaces "My donations".** (2026-11-30, user)
Donor accounts were the largest scope item. Donors track by reference or TXID. `/my-donations/` 301s to `/track/`. Phase 2.

### D-04
**One fixed wallet per coin; orders go to Postgres and to the org's webmail via SMTP; no third-party APIs.** (2026-11-30, user)

### D-05
**Numbers come from one source.** (2026-11-30)
Counts come from the DB; totals come from `settings.site_stats` and grow on confirmation. The live site's conflicting figures are not reproduced, so on-page numbers may differ slightly from live. This is an accepted parity exception.

### D-06
**Content keeps its URLs; country posts move to `/donate-by-country/<slug>/`** with 301s from the dated WordPress paths. (2026-11-30)

### D-07
**Agents commit locally after each task and never push or deploy.** (2026-11-30)

### D-08
**Route inventory: WordPress archive and Yoast sitemap URLs redirect; permanent redirects are 308.** (2026-11-30, T-003)
The live sitemap covers 68 pages + 79 posts; all map to local routes or existing redirects. The WP extras that 404'd locally (`/cause/` bare, `/category/*`, `/author/*`, `/sitemap_index.xml`, `/*-sitemap.xml`) now redirect (doc 05). Next's `permanent: true` emits 308, not 301; search engines treat them the same, so we keep it. `/cause/?id=x` lands on `/cause/x/?id=x` (Next carries the query string); harmless, left as is.

### D-09
**How the live CSS is ported (T-010/T-011).** (2026-11-30)
- `scripts/port-dc-css.mjs` copies the live `<style>` blocks verbatim: header (`dch-*`) → `header.css`, home + donate flow (`dc-*`, one block live) → `home.css`, `dcx` → `dcx.css`, `dccc` → `dccc.css`, footer (`dcf-*`) → `footer.css`. It only drops Google Fonts `@import`s, maps font names to the `next/font` variables, and extracts base64 images to `public/brand/dc-*.webp`. Re-run it rather than hand-editing; put fixes in `overrides.css`.
- The dc-* markup relies on Astra's element defaults (button `line-height:1`, inputs `width:100%; height:40px`, Plus Jakarta Sans 600 headings, `p{margin-bottom:1.75em}`, `html{font-size:112.5%}`). The same script ports **only element-level Astra/WP rules** (no theme classes) into `astra.css`, in live order, unlayered, each selector scoped with `:where(html:has(.dch-root))`: zero added specificity, so Astra-vs-dc cascade matches live, and nothing applies to `/admin`.
- Selector lists are split into one rule per selector, because Turbopack's Lightning CSS folds lists into `:is()`, which takes the highest specificity in the list (it made the reset beat `h4{font-weight:600}`).
- Side effect until Day 2: not-yet-ported pages (Tailwind-styled rebrand) now sit on Astra's base, including the 18px root font size, and look rough. They get replaced in T-030…T-036.
- `donate.css` from doc 02 is not a separate file: live keeps the donate-flow rules in the same block as the homepage, so `home.css` holds both.

### D-10
**Parity QA runs against `http://127.0.0.1:3000`, desktop at 1280px, mobile in a 390px iframe.** (2026-11-30)
This machine's screen is 1280×688 (150% scaling), so the Chrome window can't reach 1440px, and Chrome has 80% zoom saved for `localhost`. `127.0.0.1` gets default zoom, and `allowedDevOrigins: ["127.0.0.1"]` lets it hydrate. The window can't shrink to 390px either, so mobile checks load the page into a 390px same-origin iframe; dev serves `X-Frame-Options: SAMEORIGIN` for that (production stays `DENY`). Method in doc 03 §Comparison method.

### D-11
**Q-01 default applied, and the newsletter message tells the truth.** (2026-11-30, T-012/T-013)
Header, phone menu and footer show **"Track Donation" → `/track/`** in the live "Log In / Sign Up" slot (same classes, so the same position and style). The live newsletter says "Check your inbox to confirm" (double opt-in via WordPress); ours subscribes directly (F-05), so success reads "Thanks — you're subscribed." in the same `dcf-ok` style.

### D-12
**Homepage and donate card: how live's JS-built parts are reproduced, and where we differ on purpose.** (2026-11-30, T-020…T-022)
- Live builds the cause accordion, category grid, related orgs, "Causes donors are backing this year" and the reach map in the browser from inline data. We render the same markup on the server from our DB, plus three content files copied from live: `content/home-order.json` (curated category and cause order; new causes sort after, alphabetically), `content/home-top-causes.json` (the 79-cause pool, 6 "lead", photos from `public/media`) and `content/home-countries.json` (the 79 country-post cards, flags saved to `public/flags/`). The top-causes pool is shuffled after hydration, as live does on load.
- Live wraps the page in Astra `.entry-content` > Elementor `.elementor`; we keep both wrappers because their element rules (e.g. `.entry-content p {margin-bottom:1.6em}`) outrank single-class dc-* rules (D-09). Tailwind preflight is undone on public pages (`all: revert-layer`, in `base.css`) because live has none.
- **Allowed differences:** (1) coin logos and the floating coin bubbles use our `/coins/*.png`, not CoinGecko (D-04); (2) "Amount to send" shows exact amounts for USDT/USDC and, for other coins, the USD value with "use your wallet's own price" (no third-party rate API, D-04); (3) no proof-of-payment upload (TXID required, F-01); (4) no save-a-cause hearts or login toast (donor accounts are phase 2, D-03), so each cause row is ~44px wider than live with the same height; (5) the "Have a DonateCrypto account?" bar keeps its look and size but reads "Already donated through us? / Track any donation by its reference or transaction ID" with Track/Donate buttons (Q-01 default); (6) the success screen's account box becomes a "Track this donation" box linking `/track/?ref=`; (7) live numbers become DB numbers (D-05).
- The homepage card is prerendered without `useSearchParams`; `/?cause=` still 301s to `/donate/?cause=` (D-06), and `/donate/` passes the param to the same widget inside `<Suspense>`.

### D-13
**Reach map is drawn in stacked layers for smooth motion; phone footer closes before first paint.** (2026-11-30, T-100)
- Live draws the whole map in one `<svg>`. Its 79 halos "breathe" with CSS animations, which can't be composited on SVG children, so the dotted land and every halo repaint on the main thread each frame (choppy, worse on the dev build). `reach-map.tsx` now stacks: land `<svg>` (painted once) → arcs `<svg>` (own layer) → halos as HTML `<i>` with a CSS radial gradient (compositor-only animation) → dots/hubs/coins `<svg id="dcReachSvg">` (takes hover/click). Script logic, timings and sizes are live's; CSS in `overrides.css`. Only z-order change: all dots now sit above all halos (live interleaves per country); not visible at normal size.
- Second pass (user still saw lag): coins were still flown by a per-coin rAF loop calling `getPointAtLength()` and setting an SVG transform each frame, and hub rings/pings were CSS-animated SVG children, so those layers repainted every frame. Now: coins are HTML `<i class="dc-reach-coinfx">` animated with WAAPI transform keyframes (path sampled 48× once per flight, easeInOutQuad as `cubic-bezier(.455,.03,.515,.955)`); arc draw-in is a WAAPI stroke-dashoffset animation; hub rings and pings are HTML (`.dc-reach-ringfx`, `.dc-reach-pingfx`) in the halos layer; `data-paused` on the map box pauses infinite animations off-screen. No per-frame JS remains. User confirmed smooth.
- Flight speed is live's (`1700 + 3.2 × arc length` ms, a new coin every 950ms). Don't speed it up without the user asking: it's parity.
- The footer's `<details>` were closed by `FooterClient` after hydration, so at ≤780px the footer was ~2,900px taller for ~1s. An inline script right after the accordions (as live) now closes them during parse; `suppressHydrationWarning` on the four `<details>`.
- Check note: the user's Chrome has **80% zoom saved for `localhost`**, which makes everything look smaller than live. Compare at 100% (Ctrl+0) or on `127.0.0.1` (D-10).

### D-14
**The "dcg" template pages are rebuilt from live's original markup; WP layout CSS and two live quirks are copied.** (2026-12-01, T-030)
- The causes index, the 19 category hubs, the 32 guides, the guides index and editorial policy share one live template (`.dcg-root`, `<style id="dc-guides-css">`). The WP export has only each body, with classes our old import rewrote, and the frame (eyebrow, h1, lede, "Last updated", stats, "Keep reading", CTA) comes from a plugin. `scripts/import-dcg.mjs` saves each live page to `_source/html/pages/<kind>-<slug>.html` (delete a file to refresh) and writes a `dcg` field (frame + body with original classes, links mapped to our routes) into its `content/pages/*.json`. The old `html` field stays for anything else that reads it.
- `src/components/dcg/dcg-page.tsx` renders the frame. Lists live builds from its own data come from the DB: `<!--dcg:causes-->` in the body marks where `CauseIndex` (index) or `CategoryCauseCards` (category) goes. Stats are DB counts (D-05); category "Countries" leaves out the `global` pseudo-country, as live does. Order is live's: categories by `sort`, causes by country name then cause name. The body around the list sits in `display:contents` parts; `dcg-parts.css` (loaded before `dcg.css`) gives their children live's `.dcg-body > *` margins at the same specificity.
- CSS ported with `port-dc-css.mjs`: `dcg.css` (verbatim) and `wp-layout.css` (WP core `.is-layout-*` rules from global-styles, used by `wp-block-group`/`details` in the bodies, loaded after `astra.css`). Also copied: block-library's `.has-fixed-layout td/th {word-break:break-word}` (sets table column widths).
- Two live quirks copied for parity: (1) an Astra page-builder rule overrides `.dcg-wrap{max-width:900px}`, so live dcg pages run full width with 24px gutters; (2) WordPress prints admin-bar.css for every visitor, so `html` has `scroll-padding-top: 32px` (46px ≤782px), which offsets every anchor jump. Both are in `overrides.css`. (2) applies site-wide, homepage included, as on live.
- Jump pills: live's inline `onclick` is dropped from the imported HTML; `DcgJump` handles `[data-dcg-target]` the same way (smooth `scrollIntoView`). The index filter is `CauseFilter`, which filters the server-rendered list in place like live's script.
- Category "Donate to this cause" links go to `/donate/?cause=` (live: `/?cause=…#dcStepBrowse`, same mapping as D-06). The old `CausesExplorer` (rebrand) is removed.
- QA: `node scripts/check-parity.mjs dcg [prefix]` diffs our `.dcg-wrap` markup against the saved live page (QA-16).

### D-15
**Cause pages use live's `dccp` markup; a few honest differences; next/font fallback faces off.** (2026-12-01, T-031)
- `cause/[slug]/page.tsx` renders live's `.dccp-root` inside `article > .entry-content` (live has the wrapper; Astra's `.entry-content p {margin-bottom:1.6em}` sets the intent/description spacing). Styles: `dccp.css` (live `<style id="10">`, via `port-dc-css.mjs`) + the existing `dcx.css` panel (same block as home). The old "More … causes" section is gone (live has none).
- Data: cause, partner, country, totals from the DB (D-05). Photo (79 causes) = the homepage pool image (`home-top-causes.json`, same files live uses). "Source: …" line (23 causes) = `content/cause-sources.json` (`scripts/import-cause-sources.mjs`). Guide-title `lang`/`dir` = the guide post's tag from `home-countries.json` (`pt-PT`, `sw`, `fa`…). Live's wording rules are copied: "the" before 6 country names, Global = "working worldwide" / "Giving beyond borders" with no guide, one-cause countries say "This is currently the only cause we list in X" and drop "· all N causes", goal-reached % has one decimal.
- **Allowed differences:** (1) "Log in to save this cause for later" → "Already donated? Track your donation →" to `/track/`, same slot and style (D-03, Q-01); (2) "Live · updated" shows when the totals last changed (`settings.site_stats.updated`), not today's date as live does; (3) no polling of a live-totals endpoint (count-up and bar fill on view are copied: `cause-client.tsx`); (4) back link and CTA go to `/donate/` (D-06); share box shows the canonical `/cause/<slug>/` URL.
- **No next/font fallback faces on public pages** (revised in T-034). next/font lists a size-adjusted local fallback face after each family; it rendered the glyphs the Latin subsets lack (Persian, Arabic, Amharic, arrows…) 6–7% wider than live, which falls straight to plain `serif`/`sans-serif` (Afghanistan guide title 380px vs 360px; RTL posts 170px shorter). `adjustFontFallback: false` was tried first but Turbopack ignores it (fallback faces still emitted after a clean `.next`), so `overrides.css` redefines `--font-petrona/karla/inter/jakarta` without the fallback face on `html:has(.dch-root)`. The admin keeps next/font's defaults.
- QA tools: `scripts/check-parity.mjs` (was `check-dcg-parity.mjs`; sets `dcg`, `cause`) and `scripts/probe.mjs` (headless geometry diff at exact widths, doc 03 §Comparison method).

### D-16
**Donate-by-country index and country posts are rebuilt from live markup; Astra's post layout is ported by matching.** (2026-12-01, T-032)
- **Index** (`donate-by-country/page.tsx`): live's `.dbc` page (`dbc.css` = its inline `<style>`, verbatim). Data from `getDonateData()` and the DB. Live's rules copied: cards alphabetical (Global left out, so 79 countries / 279 causes); causes by the curated homepage category order, then cause order; the category line and search string list categories by number of causes; partner line "(Reg. No. …, founded …, City)" rebuilt from the stored registrations; `data-search` lowercased like PHP `strtolower` (ASCII only), with the name repeated when there is no local name; "1 cause". `DbcFilter` filters the server HTML in place, as live's script does. **Live quirk not copied:** in the Belarus and Palestine cards live orders one cause by a category it no longer has; ours follows the stored category (`check-parity.mjs dbc` compares those two cards as sets).
- **Posts** (`donate-by-country/[slug]/page.tsx`): `scripts/import-posts.mjs` saves all 79 live posts and stores `live` (title, byline, language/direction, `.dc-cp` body with original classes, prev/next, snapshot date) in `content/posts/*.json`. The page rebuilds Astra's single-post skeleton (`#content > .ast-container > #primary > .site-main > article`, entry header + meta, `post-navigation`) inside `.dcp-shell`, a wrapper carrying live's `<body>` classes (+ `dc-rtl` on RTL posts) and the post's `lang`. Live sets `<html lang>` per post; ours keeps `<html lang="en">` with the post language on the wrapper and on `.dc-cp`.
- **CSS:** `post.css` = live's three post blocks verbatim (+ one generic rule for WordPress's per-button `is-style-outline--N` variations). `post-astra.css` = every Astra main / Astra inline / block-library / global-styles class rule whose selector matches an element in the saved live posts (`port-dc-css.mjs`): selectors starting at a `body` compound are re-anchored on `.dcp-shell` at the same specificity, all others scoped `:where(.dcp-shell) …`; plus the few element and `:root` rules only the posts' Astra inline CSS has. `_source/css/wp-block-library.min.css` saved for this. `astra.css` now also keeps Astra's bare `.entry-content {word-wrap:break-word}` (long words break in narrow boxes, e.g. country-index cause names at 390px).
- Our global `home.css` `.dc-steps` grid collided with the posts' `<ol class="dc-steps">` (the only shared class); `overrides.css` resets it inside `.dcp-shell`.
- Tracker figures (raised, donors, this year, goal, bar %) are filled from the DB at render time (`src/lib/post-trackers.ts`); the translated labels stay live's. The "updated" stamp shows when totals last changed, in the post's language (D-15). Numbers written inside the translated prose ("264 271 $ US distribués…") stay as live wrote them: they are copy, not data.
- QA: `check-parity.mjs dbc` and `post` sets; `probe.mjs` for geometry.

### D-17
**Impact page uses live's `dci` markup; figures computed from the DB and yearly history.** (2026-12-01, T-033)
- `impact/page.tsx` renders live's `.dci-root` (`dci.css` = its inline `<style>`, verbatim) inside `article > .entry-content[data-ast-blocks-layout]`. Live's Astra page-builder rule removes `.dci-wrap`'s max-width, as on the dcg pages (D-14), so `overrides.css` does the same.
- Every number is ours (D-05): stats from `settings.site_stats`, years from `content/impact.json` plus donations confirmed since its snapshot, categories, top six causes and countries from the DB. Live's rules copied: categories and countries ranked by total; causes in a country by total; "Global causes" label; bar widths with one decimal (years, categories), whole % (top cards). With today's data the markup equals live's, figures included.
- Per-cause "this year vs goal" bars: live's HTML has whole numbers, then its polling script rewrites them to one decimal; visitors see the one-decimal width, so we render that (`check-parity.mjs impact` masks those inline widths). Headline total and donors count up like the cause page (`DcxNum as="div"`). Live's polling of its live-totals endpoint is not copied (D-04, D-15); "Updated" shows when totals last changed (D-15).
- `DciSearch` filters the country list in place like live's script (opens matches for queries over 2 characters).

### D-18
**Guides and the guides index render through `DcgArticle`; site figures in their stat strips come from the DB.** (2026-12-01, T-034)
- `components/dcg/dcg-article.tsx` = the JSON-LD the old `Article` gave (Article/WebPage + FAQPage) + `DcgPage` with the imported live content (D-14). Editorial policy (T-035) uses it too.
- Stat strips are editorial except a few site figures, keyed by live's label: "Verified causes", the coin counts ("Cryptocurrencies accepted", "Coins we accept", …) and the platform fee come from `getSiteStats()` (D-05). Today they equal live's.
- Live picks the second-to-last "Keep reading" link at random per request (one of the coin guides); ours shows the link saved in the snapshot. Allowed difference.

### D-19
**About, How we vet, For nonprofits, FAQ, Contact and the legal pages render live's Elementor markup; live's scripts become behaviour components.** (2026-12-01, T-035)
- Each live page is one Elementor container with an HTML widget (`.dca-root`, `.dcv-root`, `.dcn-root`, `.dcq-root`, `.dcy-root`, `.dcp/dct/dcc/dcx-root`). `scripts/import-elementor-pages.mjs` stores its `.entry-content` HTML (no styles, scripts or comments; links mapped) and live's `<body>` classes as `el` in `content/pages/page-<slug>.json`. `components/el/el-page.tsx` renders Astra's page skeleton (`#page.site > #content > .ast-container > #primary > .site-main > article > header.entry-header + .entry-content`) inside `.dce-shell <body classes> .el-<slug>`.
- CSS (`port-dc-css.mjs`): `el-<slug>.css` = each page's own `<style>`, verbatim, every selector scoped `:where(.el-<slug>)` (no added specificity, no leaks after client-side navigation; the accessibility page's `dcx-*` names would otherwise hit the homepage's `dcx` cards) and split into one rule per selector. `elementor-pages.css` = Astra / global-styles / Elementor frontend / kit / base / per-page container rules matching these saved pages, via the same matcher as the posts (`portMatched`). `_source/css/elementor/` holds the saved Elementor files.
- Live's inline scripts → `components/el/el-behaviors.tsx`: `FaqBehavior` (accordion, search that opens matches, live-region count), `ContactBehavior` and `ApplyBehavior` (live's validation, messages and status classes; submit to `submitContact` / `submitApplication`, F-03/F-04, instead of WordPress admin-ajax). The markup stays exactly live's.
- About's `data-dc-live` figures (headline total, total, donors, grants) come from `getSiteStats()` (D-05). The other counts in About's prose ("280 causes … 269 organizations") are hand-written copy on live too and stay as copy.
- Old rebrand components no longer used were removed: `forms.tsx`, `faq-list.tsx`, `article.tsx`, `share-box.tsx`.

### D-20
**`/track/` uses the dcg template's classes; the 404 copies live's Astra 404 body but not its stray theme header/footer.** (2026-12-01, T-036)
- `/track/` has no live page (live's "My donations" needed an account, D-03). It is built from dcg classes only (frame, `dcg-filter` form, `dcg-panel` status with an accent per status, `wp-block-table` details, `dcg-warn` for not found, "Keep reading", CTA). The only new CSS is the input row and the navy "Check status" pill (copies `.dcg-cta a`) in `overrides.css`. F-02 logic unchanged.
- 404: `components/not-found-404.tsx` renders live's Astra 404 body (title, sub-title, search form) in `.d404-shell` with live's `error404` body classes; `error-404.css` = Astra rules matched against the saved live 404 (`portMatched`). Live also prints Astra's stock theme header (big logo, placeholder `#services/#reviews` menu) and a "Powered by Astra" footer on its 404: a misconfiguration with dead links, **not copied** (BUG-02). Ask the user if they want it reproduced anyway.
- The search form goes to `/causes/?q=` (no WordPress search here); `CauseFilter` applies `q` on load.
- `app/not-found.tsx` handles URLs that match no route; it renders inside the root layout only, so the public chrome moved into `components/site-chrome.tsx` (CSS imports, header, main, footer, scroll-top), used by both it and `(site)/layout.tsx`. With cache components a `notFound()` 404 streams its UI (status 404; curl sees only the shell, a browser renders the full page).
- Astra's `#page {min-height:100vh}` is reset inside `.d404-shell` / `.dce-shell` (our `#page` sits inside `<main>`; it padded short pages by a viewport).

### D-21
**CSV export covers all four kinds in F-16; dashboard QA is scripted.** (2026-12-02, T-040)
- `/admin/export/[kind]/` only handled donations and subscribers; doc 05 F-16 lists donations, messages, applications and subscribers. Added `messages` and `applications` (same formula-injection guard) with "Export CSV" buttons on their dashboard pages.
- `scripts/qa-admin.mjs` (QA-06…QA-09 support): headless Chrome, dev admin credentials read from `.env.local` and never printed. `FLOWS=1` writes to the dev DB but undoes every change through the dashboard itself (reopen, rename back, wallet back); the run on 2026-12-02 left causes, `site_stats` and `coins` byte-identical to a snapshot taken before it (GL-01 untouched). Side effects that stay: receipt and security mails in Mailpit, `receipt_sent_at`/`crypto_amount` on the reopened dev donations.

### D-22
**A separate e-commerce app lives in `store/`, fenced off from DonateCrypto.** (2026-12-02, user request)
- The user asked for a store (manual-payment order flow, spec approved in their "Store Architecture & Order Flow" doc) to live in this repo "as long as it does not affect our original logic".
- `store/` is self-contained: its own `package.json`, `node_modules`, `tsconfig.json`, SQLite file (`store/.data/`) and proofs folder (`store/private/`), all gitignored except source. It imports nothing from `src/` and `src/` imports nothing from it.
- The only change on the DonateCrypto side: the root `tsconfig.json` excludes `store` and `eslint.config.mjs` ignores `store/**`, so `npm run typecheck`, `lint` and `build` never see it. Run the store's own checks with `cd store && npm test && npm run typecheck`.
- Not part of the tracker or go-live (doc 06, doc 08). Don't move it into `src/`.
- 2026-12-03: payment-method management added to the store core (`store/src/core/payment-methods.ts`): edits need the admin password (injected `verifyPassword`), write `payment_method_changes`, and email the store inbox; the coin price is a separate logged path with a >50% jump guard; a method can't be enabled half-configured. - 2026-12-03: app layer added (`store/src/app`, `store/src/server`): shop + checkout on `/`, order page `/order/<id>/?t=` (QR, upload), proof route (admin or token), `/admin/` (sign-in, orders, order review and fulfilment, payment methods), SMTP outbox sender and the reminder/auto-cancel timers started from `instrumentation.ts`. One admin from env (`ADMIN_ID`, `ADMIN_PASSWORD_HASH` as `scrypt:<salt>:<hash>`, no `$` because Next expands it in `.env`). Dev port is **3110** (3100 is used by the DonateCrypto dev server on this machine). `node scripts/seed.ts` seeds demo data with TEST wallet/bank values; `node scripts/e2e.mjs` drives the whole flow in headless Chrome (18 checks pass). Still not built: cart, accounts, optional modules, shipping-rule and warehouse admin.
- 2026-12-03: product admin added (`store/src/core/catalog.ts`, `/admin/products/`): create and edit products, per-warehouse price and stock, hide instead of delete, stock-counting switch, `catalog_changes` audit table. A stock edit carries the on-hand count the admin saw; if an order was paid meanwhile, the save is refused (`stock_changed`) so it can't overwrite the sale. SKU is fixed after creation (the product id is its lowercase SKU). The schema is applied when the database opens, so restart `next dev` after a schema change.

### D-23
**Page titles, descriptions and social tags are live's own Yoast values.** (2026-12-02, T-042)
- `scripts/import-seo.mjs` reads them from the saved live pages into `content/seo.json`; `liveMetadata()` in `src/lib/seo.ts` renders them (absolute titles, because live's separator varies). Pages live doesn't have use the route's fallback.
- Site-wide figures in the home and impact descriptions are tokens filled from `getSiteStats()` (D-05).
- Check: `node scripts/check-seo.mjs` (vs live), `ALL=1 node scripts/check-seo.mjs` (all paths, local only).

### D-24
**The production domain is `donatewithcrypto.co`.** (2026-12-02, user request)
- Set `NEXT_PUBLIC_SITE_URL=https://donatewithcrypto.co` on the host. `src/lib/site.ts` now defaults to it too, so canonical links, `metadataBase`, sitemap, robots (`Host:`), JSON-LD and email links all follow it. No other code carries the domain.
- `next.config.ts` 301-redirects `www.<domain>` to the apex (skipped on localhost).
- **Contact address:** `info@donatewithcrypto.co` replaces `support@donatecrypto.co` everywhere (`site.email`, page copy and `mailto:` links in `content/`, contact and nonprofit forms, `.env.example`, dashboard text). The saved live pages in `_source/` still carry the old address; `check-parity.mjs` maps it so parity stays green. SMTP credentials for the new mailbox are still a client item (GL-02).
- If the old `donatecrypto.co` should also point at this site, add it in the host's domain list and 301 it to the new apex (GL-05).

### D-25
**The brand name is "DonatewithCrypto" (user request, 2026-12-02).** This deliberately departs from pixel parity in the name and the logo only.
- Text: every "DonateCrypto" in `src/` and `content/` (titles, SEO tags, copy, emails, JSON-LD, footer legal line, dashboard) is now "DonatewithCrypto", as is the bare domain in running text. `site.name` drives most of it. Phrases that are not the brand ("Donate Crypto to Charity", "Donate Crypto for …") are unchanged. JSON-LD `alternateName` lists "Donate With Crypto" and the old "DonateCrypto" so searches for either find the site.
- Logos redrawn from the originals (originals are not kept in the repo; they are the live site's files): `public/brand/dc-logo-header.webp` and `dc-footer-1.webp` (icon kept, wordmark redrawn in Segoe UI Black, same navy `#001E44` and blue `#017BFD`, same 601×144 canvas so the header layout is unchanged) and the hero image, now `public/brand/donatewithcrypto-hero.png` (new name busts the image cache; its lockup is redrawn in Georgia Bold). `dc-mini-logo.webp` and `icon.svg` carry no text. The client's designer should supply final artwork; swap the files, no code change needed.
- Not changed: `public/media/2026-10-donatecrypto-impact-report-2026-1.pdf` (its contents say "DonateCrypto"), the "Global Relief Group" legal name, internal names (package, Docker containers, DB, `dc-*` CSS classes).
- `scripts/rebrand.mjs` re-applies the rename; **run it after any `import-*.mjs`**, which read the old name from `_source/`. `check-parity.mjs` maps the old name so markup parity stays green.

### D-26
**BUG-03 (unknown URLs answer 200) is accepted, not fixed (2026-12-03, T-046).** With Cache Components Next streams the prerendered shell first, so a later `notFound()` cannot change the status (documented: `node_modules/next/dist/docs/01-app/02-guides/streaming.md`). Next injects `<meta name="robots" content="noindex">`, which we verified on `/no-such-page/`, `/cause/<bad>/`, `/guides/<bad>/` and `/donate-by-country/<bad>/`. Real URLs are all prerendered or redirected, so crawlers only meet this on dead links. Revisit only if Search Console reports soft 404s.
**Lighthouse performance is below target** (T-044): mobile 58 (cause) and 45 (donate) vs ≥85. Cause: client JS blocking time and a 437 KB footer logo, both inherited from the live markup. Open until after the payment work.

### D-27
**Donors can send a screenshot of their transfer; staff review it inside the existing donation page (2026-12-03, T-110, user request).** The client wants this so staff can check a donation faster. It is a feature of the main dashboard, not a separate app.
- Donor side: an optional box on the donate confirmation screen and on `/track/` when the donor looks up by **reference** (a TXID is public on-chain, so a TXID lookup shows no upload box). Max 3 screenshots per donation, JPEG/PNG/WebP, 5 MB, type read from the file's bytes, not its name. Not offered once a donation is confirmed. Rate limit 10 uploads per hour per connection.
- Storage: table `donation_proofs` (migration `0001`), image bytes in a `bytea` column with a sha256, so it works on any host and nothing sits in a public folder. Server Action body limit raised to 6 MB in `next.config.ts` (counts multipart overhead).
- Staff side: "Donor screenshots" panel on `/admin/donations/<id>/`, an image icon in the list, an email per upload to the notify address. Images are served by `/admin/donations/<id>/proof/<proofId>/`, admin session only (signed out = 404), `no-store`, `nosniff`, sandboxed CSP. A warning shows when the same image was sent for another donation.
- **A screenshot never confirms a donation.** Staff still verify amount and recipient in the block explorer and enter the figures. The panel says so (screenshots can be edited).
- Parity: the box is not on the live site. It reuses the live `dc-conf-box` and `dcg-panel` classes so it matches each page. Logged as an intentional difference.
- Check: `node scripts/qa-proof.mjs` (16 checks; makes and deletes its own test donations).
- **D-22 note:** the `store/` app was built earlier in this session from a misreading of "payment architecture". It is not part of this feature and not used by it. It stays fenced off; delete the folder if it isn't wanted.

### D-28
**A coin can only be on once it has a valid wallet address (2026-12-03, T-111, user request).** The dashboard already had an on/off switch per coin on `/admin/wallets/`; the rule was missing.
- Turning a coin on with an empty address is refused ("Enter the … wallet address to turn it on"). A coin that is off may keep or clear its address. The address field is no longer always required.
- The address is checked for the coin's own network (`src/lib/wallet.ts`): Bitcoin, Dogecoin, XRP, Solana, EVM (`0x` + 40 hex: ETH, BNB, USDC) and TRON (USDT, TRX), generic for any coin added later. It checks shape only, so it catches typos and the wrong network but cannot prove we control the wallet; the page still asks for a small test transfer. All 9 stored addresses pass.
- At least one coin must stay on; turning off the last one is refused.
- Defence in depth: the donor-facing coin list and `submitDonation` also require a non-empty address, so a coin without one can never be shown or accepted.
- Unchanged: password re-entry, the security email on every change, `updateTag(TAGS.coins)` so donors see the change at once. No wallet address was changed by this work (GL-01).
- Check: `node scripts/qa-wallets.mjs` (12 checks; snapshots the coins table and restores it byte-for-byte).
- Not built: adding a brand-new coin (needs a network type, explorer URL and icon). Ask if wanted.

_Add new decisions as `D-29`, `D-30`…: date, the decision, why, and what it affects (doc/task IDs)._

## Open questions

| ID | Question | Default if unanswered | Affects | Status |
|---|---|---|---|---|
| Q-01 | The live header has **"Log In / Sign Up"**, but donor accounts are phase 2 (D-03). Keep the look? | Keep the same pill **in the same style and position**, labelled **"Track Donation"** → `/track/`. Layout stays identical with no dead link | T-012, P-01 | open |
| Q-02 | The live site shows a CookieAdmin consent icon/banner. Replicate? | **No.** We set no non-essential cookies; the cookie policy page explains that. Record it as an allowed difference | P-10 | open |
| Q-03 | Should stats show the live site's exact figures or live DB figures? | DB figures (D-05), seeded from `content/site-stats.json` ($27,977,913 · 108,339 donors) | P-07 | answered by D-05 |
| Q-04 | The live site has a floating "$" bubble bottom-left. What is it? | Identify it during T-020. If it's a third-party widget, omit it (D-04); if it's a native control, replicate it | P-10, T-020 | **answered 2026-11-30:** it's the USDC coin bubble (`.dc-float-5`) of the hero banner; replicated |
| Q-05 | Wallet addresses: are the 9 seeded addresses still the client's? | Keep them; launch stays blocked until the client confirms (GL-01) | GL-01 | **blocked on client** |
| Q-06 | Which inbox gets notifications, and the SMTP credentials? | `info@donatewithcrypto.co` (user, 2026-12-02); creds at deploy time | GL-02 | **blocked on client** |

## Session log

### 2026-12-03 · Session 5 (repo clean-up + Lighthouse pass)
- **Done:** removed dead code (unused `Logo`, `PageHero`, `SectionHeading`, `CauseCard`, `ArrowLink`, `ContentHtml`, `mainNav`, `featuredCountries`), the unused deps `clsx` and `lucide-react`, and the unreferenced `public/brand/grg-logo.png`; `grg-logo-footer.png` 437 KB → 4.5 KB (displayed at 46px). Reachability check: every file in `src/` is imported. Lighthouse (mobile, prod build, this machine): a11y 100 on home, donate, causes, cause, faq; best-practices 100, SEO 100. Fixes: AA contrast on the closing CTA (`#B5573A` instead of live clay `#C4623F`, 4.07:1 → 4.78:1), underlined links in `.dc-trust-panel`, footer newsletter heading h4 → h3, footer logo width/height, `public/llms.txt`.
- **Perf:** `html:has(.dch-root)` scope in astra.css/base.css/overrides.css/port script → `html:has(> body > .dch-root)` (a descendant `:has()` re-scans the whole DOM; same elements match). `content-visibility: auto` on `.dc-cause-row-wrap` and `.dc-acc-body`. Home 28–39 → ~35–40 mobile, donate 45 → 67, causes 77, cause 74–84, faq 93. **Home is still far from 100**: ~11k elements in the hero donate widget (280 cause rows, 359 year rows) and its hydration. Fixing it means changing parity markup (lazy-render rows), which needs the user's call.
- **Watch out:** `content-visibility` on whole homepage sections made axe misread backgrounds (false contrast failures); don't add it there. Lighthouse numbers on this machine swing ±10 between runs.
- **Next:** decide whether to lazy-render the donate widget rows (breaks parity) or accept home perf.


Newest at the top. Each entry: date/time, tasks finished, half-done work (file + next step), surprises, and what to do next.

### 2026-12-03 · Session 4 (finish Day 2, then payment architecture)
- **Done:** T-043 (redirect script), T-044 (a11y ok, perf open), T-045, T-046, T-050. BUG-03 accepted (D-26).
- **Left:** T-051 (final side-by-side screenshot set, never taken; `sweep.mjs` compared heights only), T-052 (client items). Perf work from D-26.
- **Surprise:** port 3000 is held by an unrelated Vite project (another repo), so `npm run dev` here cannot use it. I ran `next start -p 3010` for all checks. Use `BASE=http://localhost:3010` with `qa-admin.mjs`; `check-redirects.mjs` takes the base as an argument.
- **Next:** payment architecture.

### 2026-12-02 · Session 3 (paused by the user to host the site)
- **Done:** T-040, T-041, T-042. Production build green and smoke-tested with `npm start`.
- **Half-done:** nothing in the working tree.
- **BUG-03 (open, ours):** in the production build `/no-such-page/` answers HTTP **200** instead of 404 (soft 404), probably because the `[page]` route streams its shell before `notFound()`. Fix before search engines crawl the new site; check `/cause/<bad>/`, `/guides/<bad>/` and `/donate-by-country/<bad>/` too.
- **Watch out:** `npm run build` ran out of memory while `npm run dev` was running (dev held 4.5 GB); stop dev first. The dev server was stopped at the end of this session.
- **Next:** BUG-03, then T-043 (redirect script), T-044, T-045, T-046, T-050, T-051. GL-01 (wallet confirmation) still blocks taking real donations.

### 2026-12-01 · Session 2 (Day 2, part 1: T-030 to T-032)
- **Done:** T-030 (causes index + 19 categories, D-14), T-031 (cause ×280, D-15), T-032 (country index + 79 posts, D-16). Commits `8d5f93a`, `76541bf`, `41531a9`, `c150115`. typecheck + lint green.
- **New QA tools:** `scripts/check-parity.mjs {dcg|cause|dbc|post}` (markup vs saved live pages; all identical) and `scripts/probe.mjs <live> <local> <selector> 1440 390` (headless Chrome geometry diff at exact widths, independent of the Chrome extension). Use these for T-033+.
- **Pattern that works:** save the live page under `_source/html/…`, import its body with original classes into content JSON, port its `<style>` blocks verbatim via `port-dc-css.mjs`, keep live's wrappers (`article > .entry-content`), fill numbers from the DB, then `check-parity` + `probe`.
- **Font fallback:** resolved in T-034 (D-15 revised): CSS variables without next/font's fallback faces; RTL posts and the Afghanistan cause now match live.
- **Surprises:** another Claude session committed in this repo at the same time (`48339c3`, reach map) and shares the Chrome tab group, which made the extension unreliable (tabs closed or detached under us). The git index is shared: check `git status` before committing. Python on Windows writes CRLF; several repo files are CRLF and others LF, so check `git diff --stat` for whole-file diffs before committing.
- **Next:** T-033 (impact), T-034 (guides: the `dcg` content for all 32 guides + guides index is already imported, D-14), T-035, T-036, then Phase 4.

### 2026-11-30 · Session 1b (Day 1 re-check, T-100)
- **Done:** element-level probe of the whole homepage vs live at 1280 and in a 390px iframe. Every section's y and height is equal; the only element diffs are the Q-01 "Track Donation" label (nav starts 5px right of live), DB numbers (D-05), the cause hearts (D-12), and `next/image`'s `color: transparent` (invisible). Fixed reach-map stutter (layered, D-13) and the phone footer opening before hydration (D-13). typecheck + lint green.
- **Surprises:** the user's localhost tab is at 80% zoom (cause of "fonts look different"). The Chrome tool throttles rAF to 1fps, so it can't measure frame rates; reasoned from paint cost instead. The live tab sometimes gets another extension's overlay ("Cannot access a chrome-extension:// URL"); open a fresh tab group.
- **Next:** Day 2 from T-030.

### 2026-11-30 · Session 1 (Day 1 build) — exit gate met
- **Done:** T-000, T-001, T-003, T-010, T-011, T-012, T-013, T-020, T-021, T-022 (T-002 was already done). Commits `b3c405d` → `c58c6cd`. `typecheck`, `lint` and `npm run build` all green.
  - Header, phone menu and footer: probe-identical with live at 1280 and 390 (87px header, footer 1378/1325px, every block offset equal), dropdown hover and burger states checked.
  - Homepage: all 16 sections + the logged-out bar in live order; every section's y and height equal to live; document height **15,153px @1280 and 22,254px @390, same as live**; 60+ probed elements identical (except the bar copy, Q-01).
  - Donate card: browse/amount/address/confirm/success probe-identical (amount step 1446px @1280, 1854px @390). QA-01…05 pass (test donation `DC-H2BQKACF`, 2 Mailpit emails, duplicate caught, explorer URL accepted, `/track/` by ref and TXID). Add-email-after-submit path works (`DC-YNDCZFNZ`).
  - New decisions D-08…D-12; Q-04 answered (it's the USDC coin bubble); BUG-01 fixed (wallet address pasted as TXID).
- **Half-done:** nothing.
- **Watch out (Day 2):**
  - Every not-yet-ported page (causes, cause, country, impact, guides, about…, FAQ, contact, track, 404) now sits on Astra's base CSS (18px root font, Astra headings, preflight undone) while still using rebrand Tailwind markup, so they look rough until T-030…T-036 replace them. The admin dashboard is unaffected (scoped by `html:has(.dch-root)`).
  - Port CSS only via `node scripts/port-dc-css.mjs`. For other templates, extract their `<style>` blocks from `_source/css/<page>.inline.css` the same way (add entries to `files`). Live pages wrap content in `.entry-content` (+ `.elementor` on Elementor pages); keep those wrappers (D-09/D-12).
  - Comparison method on this machine: local as **http://127.0.0.1:3000** (localhost is zoomed 80%), desktop at **1280**, mobile in a **390px iframe** (doc 03 §Comparison method). The Chrome tool cuts output at ~1KB and blocks `key=value` text: return short hashes per selector and only dump the mismatches.
  - Don't try to POST page data from the live tab to a local server: Chrome raises a local-network permission prompt that hangs the tab.
- **Surprises:** live builds most homepage sections in JS (we server-render them from DB + three content files copied from live, D-12); Lightning CSS folds selector lists into `:is()` (changes specificity, D-09); Tailwind preflight had to be reverted on public pages; the live `$` bubble is a coin, not a widget.
- **Screenshots compared** (live vs local, same scroll): FAQ header + Causes dropdown @1280; mobile menu open @390; homepage hero @1280 and @390; donate amount step (Rural Scholars Fund, ETH selected), address step, success screen (saved: `C:\Users\OJONGR~1\AppData\Local\Temp\claude-chrome-screenshots-C9oRsw\screenshot-1796043062407-0.jpg`).
- **Next:** Day 2 prompt, starting at T-030 (causes index + categories). Open: Q-01, Q-02 (defaults applied), Q-05/Q-06 blocked on client.

### 2026-11-30 · Session 0 (planning)
- **Done:** audited the existing build (typecheck and lint green; Docker `donatecrypto-db` and `donatecrypto-mail` up; dev server on :3000). Measured the live site in Chrome: tokens, fonts, section order, header and footer structure. Added `scripts/extract-source-css.mjs` and generated `_source/css/*.inline.css` (T-002). Wrote `CLAUDE.md`, `prompt.md` and docs 01–09.
- **Findings:** the live hero is one image (`public/brand/donatecrypto-bigger-text-scaled.png`, already in the repo) with 6 `.dc-float-coin` overlays. Fonts are Petrona (headings) and Karla (UI/body); the current build uses Inter/Fraunces. The live header contains "Log In / Sign Up" (Q-01). The project isn't a git repo yet (T-000).
- **Next:** Day 1 prompt in [prompt.md](../prompt.md), starting at T-000.
