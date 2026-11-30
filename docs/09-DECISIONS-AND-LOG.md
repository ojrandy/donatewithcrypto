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

_Add new decisions as `D-09`, `D-09`…: date, the decision, why, and what it affects (doc/task IDs)._

## Open questions

| ID | Question | Default if unanswered | Affects | Status |
|---|---|---|---|---|
| Q-01 | The live header has **"Log In / Sign Up"**, but donor accounts are phase 2 (D-03). Keep the look? | Keep the same pill **in the same style and position**, labelled **"Track Donation"** → `/track/`. Layout stays identical with no dead link | T-012, P-01 | open |
| Q-02 | The live site shows a CookieAdmin consent icon/banner. Replicate? | **No.** We set no non-essential cookies; the cookie policy page explains that. Record it as an allowed difference | P-10 | open |
| Q-03 | Should stats show the live site's exact figures or live DB figures? | DB figures (D-05), seeded from `content/site-stats.json` ($27,977,913 · 108,339 donors) | P-07 | answered by D-05 |
| Q-04 | The live site has a floating "$" bubble bottom-left. What is it? | Identify it during T-020. If it's a third-party widget, omit it (D-04); if it's a native control, replicate it | P-10, T-020 | open |
| Q-05 | Wallet addresses: are the 9 seeded addresses still the client's? | Keep them; launch stays blocked until the client confirms (GL-01) | GL-01 | **blocked on client** |
| Q-06 | Which inbox gets notifications, and the SMTP credentials? | `support@donatecrypto.co`; creds at deploy time | GL-02 | **blocked on client** |

## Session log

Newest at the top. Each entry: date/time, tasks finished, half-done work (file + next step), surprises, and what to do next.

### 2026-11-30 · Session 0 (planning)
- **Done:** audited the existing build (typecheck and lint green; Docker `donatecrypto-db` and `donatecrypto-mail` up; dev server on :3000). Measured the live site in Chrome: tokens, fonts, section order, header and footer structure. Added `scripts/extract-source-css.mjs` and generated `_source/css/*.inline.css` (T-002). Wrote `CLAUDE.md`, `prompt.md` and docs 01–09.
- **Findings:** the live hero is one image (`public/brand/donatecrypto-bigger-text-scaled.png`, already in the repo) with 6 `.dc-float-coin` overlays. Fonts are Petrona (headings) and Karla (UI/body); the current build uses Inter/Fraunces. The live header contains "Log In / Sign Up" (Q-01). The project isn't a git repo yet (T-000).
- **Next:** Day 1 prompt in [prompt.md](../prompt.md), starting at T-000.
