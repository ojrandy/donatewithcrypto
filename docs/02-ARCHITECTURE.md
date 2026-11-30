# 02 · Architecture

> **Docs:** [01 Brief](01-PROJECT-BRIEF.md) · **02 Architecture** · [03 UI parity](03-UI-PARITY-SPEC.md) · [04 Data](04-DATA-MODEL.md) · [05 Flows](05-FEATURES-AND-FLOWS.md) · [06 Tracker](06-PROJECT-TRACKER.md) · [07 QA](07-TESTING-AND-QA.md) · [08 Deploy](08-DEPLOYMENT.md) · [09 Decisions](09-DECISIONS-AND-LOG.md) · [CLAUDE.md](../CLAUDE.md)
>
> **Depends on:** [01](01-PROJECT-BRIEF.md) for scope. **Feeds:** [03](03-UI-PARITY-SPEC.md) (where styles live), [04](04-DATA-MODEL.md) (data layer), [08](08-DEPLOYMENT.md) (runtime needs).

## Stack

| Layer | Choice | Notes |
|---|---|---|
| Framework | Next.js **16.4.6**, App Router, React 19.3 | `cacheComponents: true`, `partialPrefetching`, `trailingSlash: true` |
| Language | TypeScript strict | `npm run typecheck` |
| Styling | Tailwind CSS 4 (via `@tailwindcss/turbopack`) **plus** the ported live stylesheet `dc-*` | See [D-02](09-DECISIONS-AND-LOG.md#d-02) and [03](03-UI-PARITY-SPEC.md) |
| Fonts | `next/font/google`: Petrona (display), Karla (UI/body), Inter, Plus Jakarta Sans | Self-hosted at build time; no runtime calls to Google |
| DB | PostgreSQL 17 (Docker :5433 locally), Drizzle ORM | Falls back to embedded PGlite in `./.data` when `DATABASE_URL` is unset |
| Email | Nodemailer → org SMTP | Mailpit catches mail locally (http://localhost:8026) |
| Auth | iron-session cookie + bcrypt | Dashboard only |
| Validation | zod 4 | All server actions |
| QR | `qrcode` | Wallet QR codes in the donate flow |

## Folder map

```
src/app/
  layout.tsx                 root: fonts, metadata, <html>/<body>
  globals.css                Tailwind + tokens (moves to dc-* tokens in T-010)
  (site)/                    PUBLIC SITE: header/footer layout + every public route
    page.tsx                 homepage
    [page]/page.tsx          generic content pages from content/pages/page-*.json
    cause/[slug]/            cause detail (280, DB)
    causes/ + [category]/    causes index + 19 category pages
    donate/                  donation flow (DonateWidget)
    donate-by-country/ + [slug]/   country index + 79 country posts
    guides/ + [slug]/        guides index + 32 guides
    impact/ faq/ contact/ for-nonprofits/ track/
  admin/                     STAFF DASHBOARD
    login/                   public login page
    (dash)/                  authenticated area: donations, causes, wallets, messages, applications, subscribers, settings
    export/[kind]/route.ts   CSV export
    actions.ts               admin server actions (all call requireAdmin())
  actions.ts                 public server actions: donation, receipt email, contact, application, newsletter
  sitemap.ts robots.ts icon.svg
src/components/              shared UI (header, footer, donate/, explorers, forms, article, faq-list…)
src/components/admin/        dashboard UI
src/lib/
  data.ts                    cached DB reads + TAGS
  content.ts                 cached reads of content/*.json
  home-copy.ts               homepage copy that the live site hard-codes
  site.ts                    org facts, nav and footer link lists, contact topics
  db/ (schema, client, index)  Drizzle schema + Postgres/PGlite client
  mail.ts session.ts rate-limit.ts txid.ts format.ts
content/                     imported editorial content (JSON + sanitized HTML)
public/brand|coins|media     images, logos, coin icons, impact report PDF
scripts/                     fetch-source, import-content, db-setup, create-admin, extract-source-css
_source/                     LOCAL ONLY (gitignored): scraped live HTML, CSS, WP JSON = the parity reference
drizzle/                     SQL migrations
```

## Rendering and caching model

- **Server components by default.** Client components only where needed: `donate/donate-widget.tsx`, `causes-explorer.tsx`, `countries-explorer.tsx`, `mobile-nav.tsx`, `forms.tsx`, `newsletter-form.tsx`, `share-box.tsx`, `faq-list.tsx`.
- **Cache Components.** Data readers in `src/lib/data.ts` and `src/lib/content.ts` are `"use cache"` functions. DB readers are tagged with `cacheTag(TAGS.x)`.
- **Invalidation.** Dashboard actions call `updateTag(TAGS.causes | coins | stats | countries)` or `cause:<slug>`, so edits show on the public site immediately. Full tag table: [04 §Cache tags](04-DATA-MODEL.md#cache-tags).
- **Dynamic bits** (searchParams such as `/donate/?cause=`, `/track/?ref=`, admin pages) render inside `<Suspense>`, following the Next 16 Cache Components rules. If the build says "uncached data accessed outside Suspense", read `node_modules/next/dist/docs/01-app/` on Cache Components before changing anything.
- **Static params.** Cause, category, country and guide pages pre-render from data at build time.

## Request → data flows

```
Visitor ──► (site) route (server component)
              ├─ getX() from lib/data.ts ── "use cache" + cacheTag ──► Postgres
              └─ getPage()/getPost() from lib/content.ts ──► content/*.json
Visitor submits donation ──► actions.submitDonation (zod, rateLimit, txid check)
              ├─ INSERT donations (pending)
              └─ sendMail(notify org) + sendMail(donor ack)
Staff ──► /admin (requireAdmin) ──► admin/actions.confirmDonation
              ├─ UPDATE donations + causes totals + settings stats
              ├─ updateTag(causes, stats)   → public pages refresh
              └─ sendMail(tax receipt)
```

Details of every flow: [05](05-FEATURES-AND-FLOWS.md).

## Next.js 16 rules for this repo

1. Read `node_modules/next/dist/docs/` before using an API you haven't seen in this codebase. The bundled docs match the installed version; your memory may not.
2. `params` and `searchParams` are **Promises**; `await` them. Use the global `PageProps<"/route/[slug]">` and `LayoutProps<"/">` types, as existing pages do.
3. Use `updateTag()` inside server actions (not `revalidateTag` / `revalidatePath`).
4. Don't add `export const dynamic = …` or `revalidate` route configs; they conflict with `cacheComponents`.
5. `next.config.ts` holds every redirect. Add new legacy URLs there, not in middleware.
6. Keep `serverExternalPackages: ["@electric-sql/pglite"]` and the `cpus: 1` fallback; PGlite needs them.

## Styling architecture (target state after T-010…T-013)

```
src/app/globals.css          @import tailwindcss; @theme tokens = live --dc-* values (see 03 §Tokens)
src/styles/dc/               ported live CSS, one file per area, original class names kept:
  base.css                   body, headings, links, .dc-wrap, .dc-section(-alt), buttons
  header.css footer.css      site chrome
  home.css                   dc-hero, dcx, dc-reach, dc-trustbar, dc-step, dc-faq…
  donate.css                 dc-flow, dc-field, dc-txid-input, dc-conf-*…
  cause.css country.css impact.css article.css
src/app/admin/admin.css      dashboard-only styles (Tailwind utilities; parity not required)
```

Why port the CSS instead of re-deriving it in Tailwind: [D-02](09-DECISIONS-AND-LOG.md#d-02). Strip Astra/Elementor framework rules; keep only what the `dc-*` markup needs.

## Security baseline (already implemented; keep it)
- Security headers in `next.config.ts` (HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy).
- Admin: bcrypt hashes, iron-session cookie, `requireAdmin()` in every action and layout. Wallet edits require password re-entry and email an alert.
- Public actions: zod validation, DB-backed rate limits, unique `(coin_key, txid)` to block duplicate claims.
- Content HTML is sanitized at import time (`sanitize-html`).
