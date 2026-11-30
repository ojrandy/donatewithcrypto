# 01 · Project brief

> **Docs:** **01 Brief** · [02 Architecture](02-ARCHITECTURE.md) · [03 UI parity](03-UI-PARITY-SPEC.md) · [04 Data](04-DATA-MODEL.md) · [05 Flows](05-FEATURES-AND-FLOWS.md) · [06 Tracker](06-PROJECT-TRACKER.md) · [07 QA](07-TESTING-AND-QA.md) · [08 Deploy](08-DEPLOYMENT.md) · [09 Decisions](09-DECISIONS-AND-LOG.md) · [CLAUDE.md](../CLAUDE.md) · [prompt.md](../prompt.md)
>
> **Feeds:** every task in [06](06-PROJECT-TRACKER.md) traces back to a goal (G-x) here.

## Situation

donatecrypto.co is Global Relief Group's crypto donation program (US 501(c)(3), founded 1999, giving through the site since 2021).
The live site runs on WordPress (Astra theme, Elementor, custom HTML blocks). **The client lost all of its source code and admin access.**
We are rebuilding it from what is publicly visible.

Already done: the live content was scraped into `_source/` and imported into `content/` and the database. A working Next.js 16 app exists with the public site, the donation flow and a staff dashboard (see [06 §Baseline](06-PROJECT-TRACKER.md#baseline-already-built)).
The public site currently has a **rebranded** look. The user has since asked for it to **look and behave exactly like the live site** ([D-01](09-DECISIONS-AND-LOG.md#d-01)).

## Goals

| ID | Goal | Measured by |
|---|---|---|
| G-1 | **Visual and UX parity.** A visitor can't tell the new site from the old one at 1440px or 390px. | Every P-xx row in [03](03-UI-PARITY-SPEC.md#page-parity-checklist) is ✅ |
| G-2 | **Content parity.** Same pages, copy, images and SEO titles and descriptions. | QA-20 to QA-22 in [07](07-TESTING-AND-QA.md) |
| G-3 | **URL parity.** Every old URL resolves (200 or 301) to the same content. | QA-23 redirect test |
| G-4 | **Working donations.** Pick cause → coin → wallet/QR → TXID → saved, emailed, trackable, confirmable by staff. | Flows F-01 to F-05 in [05](05-FEATURES-AND-FLOWS.md) |
| G-5 | **Staff dashboard** so the client never depends on a developer to edit causes, wallets, totals or the inbox. | F-10 to F-16 |
| G-6 | **Ship in 2 days** (2026-11-30 → 2026-12-01), production build green and deploy-ready. | [08 go-live checklist](08-DEPLOYMENT.md#go-live-checklist) |

## Scope

### In
- Every public page template on the live site: home, causes index, 19 category pages, 280 cause pages, donate, donate-by-country index plus 79 country posts, 32 guides, impact, about, FAQ, contact, for-nonprofits, how-we-vet-causes, editorial and legal pages, 404.
- Header, footer, mobile menu, newsletter signup, FAQ accordions, cause/country explorers, share box, floating coins and stats, all matching the live site.
- Donation flow with the live site's steps and visuals, backed by our server actions.
- `/track/`, which replaces "My donations" (D-03).
- Staff dashboard at `/admin/` (no live equivalent, so it only needs to be clean and consistent; parity doesn't apply).
- SEO: Yoast titles and descriptions carried over, sitemap, robots, JSON-LD, 301s.

### Out of scope (phase 2; don't build unless the user asks)
- Donor accounts (login, signup, saved causes, history). The live header's "Log In / Sign Up" is handled per [Q-01](09-DECISIONS-AND-LOG.md#open-questions).
- Monthly reminder emails (pledges are recorded but not scheduled).
- Automatic on-chain verification (staff verify with the explorer link).
- Third-party APIs of any kind: price feeds, analytics, chat widgets, CAPTCHAs.
- A cookie consent banner. The live site has one (CookieAdmin), but we set no non-essential cookies; see [Q-02](09-DECISIONS-AND-LOG.md#open-questions).

## Users

| User | Needs |
|---|---|
| Donor (desktop and mobile, often first-time crypto giver) | Find a cause fast, trust it, copy the right address on the right network, get proof and a receipt. |
| Donor in a non-English country | Country post in their language (79 posts, several languages). |
| GRG staff (non-technical) | Confirm donations, edit causes, wallets and totals, read messages and applications, export CSV. |
| Nonprofit applying to be listed | Application form on `/for-nonprofits/`. |

## Constraints
- Next.js 16 / React 19 / Tailwind 4 / Postgres (Drizzle). Read [02](02-ARCHITECTURE.md) before coding.
- The client controls DNS and SMTP; we wire them at deploy time ([08](08-DEPLOYMENT.md)).
- One fixed wallet per coin (9 coins). The client must confirm the seeded addresses before launch (GL-01).

## Success = definition of shipped
1. All tasks in [06](06-PROJECT-TRACKER.md) through Day 2 are `done`, or `blocked` only on a client item.
2. `npm run build` passes; QA-01 to QA-30 pass ([07](07-TESTING-AND-QA.md)).
3. The side-by-side screenshots of every template match at 1440px and 390px.
4. The user has a deploy runbook with only client-side blanks left ([08](08-DEPLOYMENT.md)).
