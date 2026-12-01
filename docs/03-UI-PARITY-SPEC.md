# 03 · UI parity spec

> **Docs:** [01 Brief](01-PROJECT-BRIEF.md) · [02 Architecture](02-ARCHITECTURE.md) · **03 UI parity** · [04 Data](04-DATA-MODEL.md) · [05 Flows](05-FEATURES-AND-FLOWS.md) · [06 Tracker](06-PROJECT-TRACKER.md) · [07 QA](07-TESTING-AND-QA.md) · [08 Deploy](08-DEPLOYMENT.md) · [09 Decisions](09-DECISIONS-AND-LOG.md) · [CLAUDE.md](../CLAUDE.md)
>
> **Depends on:** [D-01](09-DECISIONS-AND-LOG.md#d-01) (parity, not rebrand) and [D-02](09-DECISIONS-AND-LOG.md#d-02) (port the live CSS). **Feeds:** tracker tasks T-010 to T-055 and visual checks QA-10 to QA-15 in [07](07-TESTING-AND-QA.md).

**The rule:** the live site is the spec. Match its layout, section order, copy, colors, type, spacing, radii, imagery, hover states, animations and responsive behavior.
Where this doc and the live site disagree, the live site wins; fix this doc.

## Reference sources (in priority order)

1. **Live site:** https://donatecrypto.co, opened in the user's Chrome through the Claude-in-Chrome tools.
2. **Saved HTML:** `_source/html/home.html`, `impact.html`, `donate-by-country.html`, `cause-sample.html`, `causes/*.html` (280). Markup and class names are exact.
3. **Extracted CSS:** `_source/css/<page>.inline.css`, regenerated with `node scripts/extract-source-css.mjs`. The bespoke `dc-*` rules are in here. Each file's header lists the external Astra/Elementor stylesheets, which you can fetch for reference only.
4. **Copy:** `_source/home-copy.txt`, `content/*.json`, `src/lib/home-copy.ts`.

> `_source/` is gitignored. If it's missing, run `npm run content:fetch`, then `node scripts/extract-source-css.mjs`.

## Tokens (measured on the live site, 2026-11-30)

Use these exact values. They replace the rebrand tokens in `src/app/globals.css` (task T-010).

| Token (live name) | Hex | Used for |
|---|---|---|
| `--dc-ink` | `#1B2340` | Headings, primary text, navy sections, trust bar, footer bg, "Donate Now" pill |
| `--dc-ink-soft` | `#4A5170` | Body copy |
| `--dc-muted` | `#9097B7` | Captions, meta |
| `--dc-link` | `#8F5710` | Links, eyebrow/kicker text |
| `--dc-amber` | `#E8A33D` | Primary accent, highlights, coin rings |
| `--dc-amber-deep` | `#C97F1F` | Accent hover / deep accent text |
| `--dc-clay` | `#C4623F` | Secondary accent |
| `--dc-sage` | `#6B8F71` | Tertiary accent |
| `--dc-paper` | `#FAF6EF` | Header bg, cards, default section bg |
| `--dc-paper-2` | `#F1EADA` | `.dc-section-alt` bg |
| `--dc-line` | `#E3DCC9` (light) / `#2A335A` (on navy) | Borders, dividers |
| page bg (body) | `#F5F0E8` | `<body>` background |
| success green | `#2F7D3E` | Verified badges, progress bars, confirmations |
| footer text | `#C7CBDB` | Text on the navy footer |
| Astra leftovers | `#060097`, `#1E293B`, `#67768E` | Only where the live page still shows them (some links, guide body). Check before using. |

Radii: pills `999px`; cards `10px` / `14px` / `12px`; large panels `18px` / `20px`; inputs `8px` / `5px`.

## Typography

| Role | Family | Weights | Live sample |
|---|---|---|---|
| Display / headings | **Petrona**, Georgia, serif | 500, 600, 700 | h1 54px/62px 600; section h2 `clamp(26px,3vw,34px)` 600; card h3 15.5–21px 600 |
| UI + body | **Karla**, system-ui, sans-serif | 400, 500, 600, 700 | nav 14.5px 500; buttons 13.5–15px 500–700; body 18px/29.7px |
| Eyebrows / kickers | Karla 700, 11.5px, letter-spacing 0.92px (0.08em), uppercase, `--dc-link` | | |
| Some Astra blocks | Inter 400/600, Plus Jakarta Sans 600 | | Guides/legal pages; check per page |
| Mono | `monospace` | | Wallet addresses, TXIDs |

Load them all with `next/font/google` in `src/app/layout.tsx` and expose CSS variables (`--font-petrona`, `--font-karla`, `--font-inter`, `--font-jakarta`). Don't keep Fraunces.

## Layout system

- Container: `.dc-wrap { max-width: 1180px; margin: 0 auto; padding: 0 clamp(16px, 5vw, 24px) }`
- Sections: `.dc-section { padding: 76px 0 }`; `.dc-section-alt` adds the `--dc-paper-2` background. Section heads: `max-width: 640px; margin-bottom: 44px`.
- Breakpoints used live: **544px**, **921/922px** (Astra mobile/desktop switch), plus 560, 780, 880 and 1080px inside `dc-*` blocks. Copy each block's media queries as they are.
- Respect `prefers-reduced-motion` the way the live CSS does (floating coins, counters).

## Global components

| ID | Component | Live spec | Our file |
|---|---|---|---|
| P-01 | **Header** | Classes `dch-*` (not `dc-*`), switches to the burger at **≤900px** (its own breakpoint, not Astra's 921). `#FAF6EF` bg, 87px tall. Left: heart/coin logo + "DonateCrypto" wordmark with the tagline *"Where cryptocurrency meets compassion"* underneath. Right: Causes ▾ · Guides ▾ · How It Works · About ▾ · FAQ · **Log In / Sign Up** (see Q-01) · **Donate Now** (navy `#1B2340` pill, 999px, `11px 22px`, Karla 15px). Dropdowns list the same links as the live menus. Sticky behavior must match live. | `src/components/header.tsx`, `mobile-nav.tsx`, `logo.tsx` |
| P-02 | **Mobile menu** (≤921px) | Same as Astra: hamburger, slide-down panel, dropdowns as accordions | `mobile-nav.tsx` |
| P-03 | **Footer** | Navy `#1B2340` bg, text `#C7CBDB`. Newsletter block "Get updates on causes and impact". Link columns: Causes (all 19 categories + All causes + Donate by country), Guides (how-to, each coin, each wallet/exchange, help topics), About/legal. GRG footer logo. Copy the link order from the live footer exactly. | `footer.tsx`, `newsletter-form.tsx`, `lib/site.ts` (`footerNav`, `legalNav`) |
| P-04 | Buttons | Navy pill (Donate Now), amber pill, outline/white pill (`#fff` bg, navy text, 13.5px 700, `9px 18px`) | `src/styles/dc/base.css` |
| P-05 | Cause card | `#FAF6EF` card, radius 10px, padding `11px 13px`, image, name (Karla 14px 600), category/country meta, progress bar (green), "Donate" link | `causes-explorer.tsx`, home sections |
| P-06 | FAQ accordion | `.dc-faq-item/.dc-faq-q/.dc-faq-icon/.dc-faq-a`, plus/minus icon, one open at a time if live does that | `faq-list.tsx` |
| P-07 | Stats | `.dc-stat-num` (Petrona) + `.dc-stat-label`; values from `getSiteStats()` | home, impact |
| P-08 | Trust bar | `.dc-trustbar`, navy, ~147px, 4 `.dc-trust-item` with `.dc-trust-link` | home |
| P-09 | Floating coins | `.dc-float-coin` ×6 over the hero banner, coin PNGs from `public/coins`, gentle float animation | home hero |
| P-10 | Floating widgets | Bottom-left: CookieAdmin cookie icon (Q-02: not replicated). The "$" bubble is the USDC floating coin `.dc-float-5`, part of P-09 (Q-04 answered). Bottom-right: Astra scroll-to-top `#ast-scroll-top`, shown after 300px. | `scroll-top.tsx` |

## Page parity checklist

Status values: ⬜ not started · 🟨 in progress · ✅ matches at 1440 + 390 · ⛔ blocked. The tracker task in brackets owns each row.

| ID | Page / template | Live URL | Local URL | Reference file | Status |
|---|---|---|---|---|---|
| P-20 | **Home** [T-020, T-021] | `/` | `/` | `_source/html/home.html` | ✅ 2026-11-30 (1280 + 390: every section y/height and 60+ probed elements identical) |
| P-21 | Donate flow [T-022] | `/?cause=<slug>` → our `/donate/?cause=` | `/donate/` | `home.html` (`dc-flow` markup) | ✅ 2026-11-30 (browse, amount, address, confirm, success; allowed differences in D-12) |
| P-22 | Causes index [T-030] | `/causes/` | `/causes/` | `_source/html/pages/page-causes.html` | ✅ 2026-12-01 (1265 + 390: all 1,312 elements identical, doc 15,763/28,279px; filter + jump same as live) |
| P-23 | Category page ×19 [T-030] | `/causes/<category>/` | same | `_source/html/pages/category-*.html` | ✅ 2026-12-01 (education + veterans element-identical at 1265 + 390; all 19 markup-identical, QA-16) |
| P-24 | Cause detail ×280 [T-031] | `/cause/?id=<slug>` | `/cause/<slug>/` | `_source/html/causes/*.html`, `cause-sample.html` | ✅ 2026-12-01 (5 causes in 4 categories, incl. longest story, Global, photo, source line: doc height and every element = live @1440 + 390 except D-15 differences; all 280 markup-identical, QA-16) |
| P-25 | Donate by country index [T-032] | `/donate-by-country/` | same | `donate-by-country.html` | ✅ 2026-12-01 (heights = live @1440 + 390; markup identical; search + region chips same) |
| P-26 | Country post ×79 [T-032] | `/2026/08/20/<slug>/` | `/donate-by-country/<slug>/` | `_source/html/posts/*.html` | ✅ 2026-12-01 (FR, EN, ES element-identical @1440 + 390; RTL fa/ar identical with D-15 font fix; all 79 markup-identical) |
| P-27 | Impact [T-033] | `/impact/` | same | `impact.html` | ✅ 2026-12-01 (heights = live @1440 + 390; markup identical, D-17) |
| P-28 | Guides index [T-034] | `/guides/` | same | `_source/html/pages/page-guides.html` | ✅ 2026-12-01 (height = live @1440 + 390; markup identical) |
| P-29 | Guide article ×32 [T-034] | `/guides/<slug>/` | same | `_source/html/pages/guide-*.html` | ✅ 2026-12-01 (3 guides element-identical @1440 + 390; all 32 markup-identical, D-18) |
| P-30 | About, How we vet, Editorial policy, For nonprofits [T-035] | same paths | same | live | ✅ 2026-12-01 (About, How we vet, For nonprofits element-identical/height = live @1440 + 390; Editorial on dcg; D-19) |
| P-31 | FAQ [T-035] | `/faq/` | same | live | ✅ 2026-12-01 (element-identical @1440 + 390; accordion + search = live) |
| P-32 | Contact [T-035] | `/contact/` | same | live | ✅ 2026-12-01 (element-identical @1440 + 390; form validation = live, submits to F-03) |
| P-33 | Legal: privacy, terms, cookie, accessibility [T-035] | same | same | live | ✅ 2026-12-01 (heights = live @1440 + 390; markup identical) |
| P-34 | Track a donation [T-036] | (`/my-donations/` was login-gated) | `/track/` | No live equivalent: build in the live visual language | ✅ 2026-12-01 (dcg template classes; F-02 works; D-20) |
| P-35 | 404 [T-036] | any bad URL | same | live 404 | ✅ 2026-12-01 (live 404 body identical @1440 + 390; live's stray theme header/footer not copied, BUG-02) |
| P-36 | Header + footer + mobile nav [T-011, T-012] | all | all | live | ✅ 2026-11-30 (1280 + 390, probe-identical) |

### Home section order (measured at 1440px; heights for sanity checks)

| # | Section (live class) | Bg | ~Height | Heading |
|---|---|---|---|---|
| 1 | `dc-hero-banner-wrap` | image | 1035 | Banner image `public/brand/donatecrypto-bigger-text-scaled.png` (logo, "Where crypto meets compassion", "DONATE CRYPTOCURRENCY", photo circles) + 6 floating coins |
| 2 | `dc-wrap.dc-hero` | — | 947 | "Your crypto can reach the cause you actually care about." + lede + 4 stats + donate CTA |
| 3 | `dcx.dcx-sec` | `#FAF6EF` | 935 | "Causes donors are backing this year" (cause cards) |
| 4 | `dc-reach` | — | 885 | "Crypto from anywhere. Causes everywhere." |
| 5 | `dc-section.dc-section-alt` | `#F1EADA` | 1133 | "How we make sure your gift reaches somewhere real" |
| 6 | `dc-trustbar` | `#1B2340` | 147 | (trust items) |
| 7 | `dc-section` | — | 751 | "Every gift moves straight onto the blockchain — no…" |
| 8 | `dc-section` | — | 487 | "How giving crypto here actually works" (steps, anchor for "How It Works") |
| 9 | `dc-section-alt` | `#F1EADA` | 1379 | "Every cause is organized so you can find it fast" (19 categories) |
| 10 | `dc-section` | — | 769 | "Behind every category is a community like this one" |
| 11 | `dc-section` | — | 569 | "Why donors are choosing to give in crypto" |
| 12 | `dc-section-alt` | `#F1EADA` | 808 | "Common questions" |
| 13 | `dc-section-alt` | `#F1EADA` | 1334 | "Organizations doing related work worldwide" |
| 14 | `dc-section` | — | 529 | "Run a nonprofit or verified cause? Get listed on DonateCrypto" |
| 15 | `dc-section` | — | 1202 | "Your next donation could change one of these stories" |
| 16 | `section.dccc` (outside `<main>`) | — | 699 | "Where your crypto gift goes" (partner-org carousel) |
| — | footer | `#1B2340` | 1378 | |

Also between rows 1 and 2: `#dcLoggedOutBar.dc-welcome-bar` (79px, "Have a DonateCrypto account? Log in…"). Measured at 1280px (the widest this machine's screen allows); live total there is 15,153px.

Total document height at 1440px wide: ~15,150px. If ours differs by more than 5%, a section is missing or mis-sized.

## Comparison method

Do this for every P-row before marking it ✅. Record the result in the tracker note.

1. **Load the tools once:** `ToolSearch select:mcp__claude-in-chrome__tabs_context_mcp,mcp__claude-in-chrome__tabs_create_mcp,mcp__claude-in-chrome__navigate,mcp__claude-in-chrome__computer,mcp__claude-in-chrome__javascript_tool,mcp__claude-in-chrome__resize_window,mcp__claude-in-chrome__browser_batch,mcp__claude-in-chrome__tabs_close_mcp`. Call `tabs_context_mcp`, then open **two new tabs**: live and local.
2. **Same viewport:** `resize_window` 1440×900, then 390×844 (mobile). Compare both widths.
3. **Screenshots by section:** scroll both tabs to the same section and screenshot each (`scale: 0.5` keeps it cheap). Compare order, alignment, image crops, colors and type.
4. **Measure, don't eyeball.** Run the probe below in both tabs and diff the output. Any font, size, weight, color, bg, radius or padding mismatch is a bug, and so is a height difference over 4px on a component (over 5% on a section).
5. **States:** hover nav items and buttons, open dropdowns, open an FAQ item, open the mobile menu, and step through the donate flow. Each must look the same.
6. Fix, reload and re-probe. Close your tabs when done. Avoid anything that triggers `alert/confirm` dialogs.

**Preferred since T-031: headless probe.** `node scripts/probe.mjs <live-url> <local-url> <selector> 1440 390` renders both URLs in a private headless Chrome at exact widths and diffs every element under the selector (position, size, font, colours, text start). It doesn't touch the user's Chrome, so it works when the extension is flaky or another session shares the tab group. `ROWS=a-b` prints a range; `EVAL='<js>'` evaluates an expression on both pages. Use the extension below for screenshots and interaction states.

**On this machine** (screen 1280×688 at 150% scaling, Chrome zoom 80% saved for `localhost`):
- Open the local site as **http://127.0.0.1:3000** (zoom is per host, so this gets 100% like the live tab). `allowedDevOrigins` allows it (D-10).
- Desktop width is **1280px** for both tabs; the window can't grow past the screen.
- **Mobile (390px):** the window can't shrink either, so load the page into a 390px same-origin iframe overlay in each tab and probe `iframe.contentDocument`:
  `const f=document.createElement('iframe'); f.style.cssText='position:fixed;left:0;top:0;width:390px;height:100vh;border:0;outline:2px solid red;z-index:2147483647'; f.src='/faq/'; document.body.appendChild(f)`. Dev serves `X-Frame-Options: SAMEORIGIN` for this (production stays `DENY`).
- The tool blocks output that looks like `key=value` pairs or query strings: strip `=`/`?` from strings you return. Output is cut at ~1 KB, so probe a few selectors at a time.

### Style probe (paste into `javascript_tool` on both tabs)

```js
const toHex = c => { const m = c.match(/[\d.]+/g); return m ? '#' + m.slice(0,3).map(x => (+x|0).toString(16).padStart(2,'0')).join('') + (m[3] !== undefined && +m[3] < 1 ? `/${m[3]}` : '') : c; };
const probe = sel => [...document.querySelectorAll(sel)].slice(0, 3).map(e => { const s = getComputedStyle(e), r = e.getBoundingClientRect();
  return [sel, s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.lineHeight, s.letterSpacing, toHex(s.color), toHex(s.backgroundColor), s.borderRadius, s.padding, Math.round(r.width)+'x'+Math.round(r.height)].join(' | '); }).join('\n');
['body','header','header a','h1','h2','h3','p','.dc-section','.dc-section-alt','.dc-wrap','.dc-stat-num','.dc-stat-label','.dc-trustbar','.dc-faq-q','footer','footer a','a[href*="donate"]']
  .map(probe).filter(Boolean).join('\n') + '\nDOC ' + document.body.scrollHeight + ' @ ' + innerWidth;
```

Swap the selector list for the page under test (for example `.dc-flow`, `.dc-txid-input`, `.dc-conf-box` on the donate flow). Probe results must not include query strings or cookies, or the tool blocks the output.

## Things that are not parity (allowed differences)

- `/track/` replaces login-gated "My donations" (D-03).
- The admin dashboard has no live equivalent. It uses the same tokens and fonts so it feels like the same brand.
- No WordPress admin bar, Elementor wrappers, cookie plugin or third-party scripts.
- Hard-coded live numbers become live DB numbers. They may differ slightly from the live site; that's expected (D-05).
