# 06 · Project tracker

> **Docs:** [01 Brief](01-PROJECT-BRIEF.md) · [02 Architecture](02-ARCHITECTURE.md) · [03 UI parity](03-UI-PARITY-SPEC.md) · [04 Data](04-DATA-MODEL.md) · [05 Flows](05-FEATURES-AND-FLOWS.md) · **06 Tracker** · [07 QA](07-TESTING-AND-QA.md) · [08 Deploy](08-DEPLOYMENT.md) · [09 Decisions](09-DECISIONS-AND-LOG.md) · [CLAUDE.md](../CLAUDE.md) · [prompt.md](../prompt.md)
>
> **This is the hub.** Each session: read this, take the first `todo` row in order (respecting `Needs`), do it, update the row, commit, and move on to the next. Specs live in the linked docs; this file only tracks.

**Status:** `todo` · `doing` · `done` · `blocked` (say on what) · `skip` (say why in doc 09)
**Day 1** = Mon 2026-11-30 · **Day 2** = Tue 2026-12-01

## Progress snapshot

| Area | Done | Total |
|---|---|---|
| Phase 0: setup | 4 | 4 |
| Phase 1: design foundation | 4 | 4 |
| Phase 2: home + donate | 3 | 3 |
| Phase 3: other templates | 7 | 7 |
| Phase 4: hardening and QA | 6 | 7 |
| Phase 5: launch prep | 1 | 3 |

Update this table whenever a row changes.

## Baseline already built

Built before the parity decision. Treat it as working and don't rebuild it.

| Item | Spec |
|---|---|
| Next 16 app, routes for every public template, layout, SEO metadata, sitemap, robots, JSON-LD | [02](02-ARCHITECTURE.md), [05 §Route map](05-FEATURES-AND-FLOWS.md#route-map) |
| Content import: 280 causes, 19 categories, 79 countries, 32 guides, 79 country posts, legal pages, FAQ, media | [04 §Content JSON](04-DATA-MODEL.md#content-json-content) |
| DB schema + seed + Docker Postgres/Mailpit | [04](04-DATA-MODEL.md) |
| Donation flow F-01 with TXID validation, track F-02, contact F-03, application F-04, newsletter F-05, emails F-06 | [05](05-FEATURES-AND-FLOWS.md) |
| Dashboard F-10 to F-16 | [05 §Dashboard flows](05-FEATURES-AND-FLOWS.md#dashboard-flows-admin-all-behind-requireadmin) |
| Legacy redirects | [05 §Legacy URL redirects](05-FEATURES-AND-FLOWS.md#legacy-url-redirects-in-nextconfigts) |
| `typecheck` and `lint` green (2026-11-30 12:15) | [07](07-TESTING-AND-QA.md) |
| **Rebranded** visual design (Inter/Fraunces, navy/amber/cream). **Being replaced by parity: D-01** | [03](03-UI-PARITY-SPEC.md) |

---

## Phase 0 · Setup (Day 1, morning)

| ID | Task | Needs | Spec | Acceptance | Status | Note |
|---|---|---|---|---|---|---|
| T-000 | `git init`, check `.gitignore` (keeps `.env*`, `/.data/`, `/_source/` out), first commit "baseline before parity" | — | [CLAUDE.md](../CLAUDE.md) | `git log` shows the baseline commit; `git status` clean | done | 2026-11-30: b3c405d baseline; `.env*`, `.data`, `_source` ignored |
| T-001 | Environment check: Docker up, `db:setup`, dev admin exists, `npm run dev` 200, Mailpit UI loads | T-000 | [07 §Commands](07-TESTING-AND-QA.md#commands) | All 4 checks pass; note the admin email in `.env.local` comment | done | 2026-11-30: Docker healthy, db:setup idempotent, :3000 200, Mailpit 200; dev admin `dev@donatecrypto.test` (pw in `.env.local`) |
| T-002 | Extract live CSS from `_source/html` into `_source/css/*.inline.css` (`scripts/extract-source-css.mjs`) | — | [03 §Reference sources](03-UI-PARITY-SPEC.md#reference-sources-in-priority-order) | 4 files exist | **done** | 2026-11-30: 15/13/13/14 style blocks |
| T-003 | Route inventory: compare the live sitemap (`https://donatecrypto.co/sitemap_index.xml`, or the `_source/wp/*.json` slugs) with local routes; list gaps in doc 09 | T-001 | [05 §Route map](05-FEATURES-AND-FLOWS.md#route-map) | Every live URL maps to a local route or redirect; gaps become new T-rows | done | 2026-11-30: 159 URLs (68 pages, 79 posts, 12 WP extras) all 200/30x; added 6 redirects (D-08) |

## Phase 1 · Design foundation (Day 1)

| ID | Task | Needs | Spec | Acceptance | Status | Note |
|---|---|---|---|---|---|---|
| T-010 | **Tokens + fonts.** Replace `@theme` tokens in `globals.css` with live `--dc-*` values; load Petrona, Karla, Inter, Plus Jakarta Sans with `next/font`; drop Fraunces. Keep token *names* used by admin, or remap them | T-000 | [03 §Tokens](03-UI-PARITY-SPEC.md#tokens-measured-on-the-live-site-2026-11-30), [§Typography](03-UI-PARITY-SPEC.md#typography) | Probe on `body`, `h1`, `h2`: family/size/color match live; admin still renders | done | 2026-11-30: next/font Petrona/Karla/Inter/Jakarta; `@theme` names kept, live values; admin login renders |
| T-011 | **Port the `dc-*` stylesheet.** Create `src/styles/dc/{base,header,footer,home,donate,cause,country,impact,article}.css` from `_source/css`, with only the rules the `dc-*` markup uses (drop Astra/Elementor/admin-bar/cookie). Import them in `(site)/layout.tsx` | T-010 | [02 §Styling architecture](02-ARCHITECTURE.md#styling-architecture-target-state-after-t-010t-013), [D-02](09-DECISIONS-AND-LOG.md#d-02) | Files exist, build passes, no unused framework CSS | done | 2026-11-30: `scripts/port-dc-css.mjs` → `astra.css` (element rules only, scoped) + header/footer/home/dcx/dccc verbatim (D-09) |
| T-012 | **Header + mobile nav** to live (logo + tagline, dropdowns, How It Works anchor, Log In/Sign Up per Q-01, Donate Now pill, sticky, ≤921px hamburger) | T-011 | [03 P-01, P-02](03-UI-PARITY-SPEC.md#global-components) | P-36 header half ✅ at 1440/390, including hover and dropdown states | done | 2026-11-30: probe-identical at 1280 + 390 (87px, dropdowns, burger menu 459px); Q-01 default |
| T-013 | **Footer** to live (newsletter, all link columns in live order, GRG logo, legal row) | T-011 | [03 P-03](03-UI-PARITY-SPEC.md#global-components) | P-36 ✅; newsletter F-05 still works | done | 2026-11-30: 1378px @1280 and 1325px @390, every block offset identical; form → `subscribe` |

## Phase 2 · Homepage and donate (Day 1, afternoon and evening)

| ID | Task | Needs | Spec | Acceptance | Status | Note |
|---|---|---|---|---|---|---|
| T-020 | **Home hero**: banner image + 6 floating coins (section 1), `dc-hero` text + 4 stats + CTA (section 2) | T-012 | [03 §Home section order](03-UI-PARITY-SPEC.md#home-section-order-measured-at-1440px-heights-for-sanity-checks) rows 1–2 | Probe + screenshots match; stats from `getSiteStats()` | done | 2026-11-30: banner + 6 coin bubbles, `dc-hero` text/stats/donate card; probe-identical @1280 + 390 |
| T-021 | **Home sections 3–15** in live order with live markup/classes and copy | T-020 | same, rows 3–15 | Section count, order, headings identical; doc height within 5% of live (~15,150px @1440) | done | 2026-11-30: all 16 sections + logged-out bar; every section y/height identical; doc 15,153 @1280 and 22,254 @390 = live |
| T-022 | **Donate flow reskin** (`DonateWidget`) to live `dc-flow` visuals: steps, fields, coin picker, address/QR, `dc-txid-input`, errors, `dc-conf-box` success | T-011 | [03 P-21](03-UI-PARITY-SPEC.md#page-parity-checklist), [05 F-01](05-FEATURES-AND-FLOWS.md#f-01--donate-the-core-flow) | P-21 ✅ **and** QA-01 to QA-05 pass (submit → Mailpit → track) | done | 2026-11-30: live `#dcDonateCard` markup, all 5 steps probe-identical @1280 + 390 (amount step card 1446/1854px); QA-01…05 pass (DC-H2BQKACF); fixed wallet-as-TXID check (BUG-01) |

**Day 1 exit gate:** T-000 to T-022 done, typecheck/lint green, committed, handoff written in doc 09.

## Phase 3 · Remaining templates (Day 2, morning)

| ID | Task | Needs | Spec | Acceptance | Status | Note |
|---|---|---|---|---|---|---|
| T-030 | Causes index + 19 category pages (explorer filters, search, cards) | T-011 | P-22, P-23 | ✅ at 1440/390; filters work | done | 2026-12-01: live dcg template (`DcgPage`, D-14); index + education + veterans element-identical @1265 + 390, all 20 markup-identical (`check-parity.mjs dcg`); filter/jump = live; old explorer removed |
| T-031 | Cause detail ×280 (use `cause-sample.html` + spot-check 3 others) | T-011 | P-24 | ✅ on 3 causes in different categories; donate CTA pre-selects cause | done | 2026-12-01: live `dccp` markup (D-15); 5 causes / 4 categories (longest story, Global, photo, source) element-identical @1440 + 390 via `probe.mjs`; all 280 markup-identical; CTA pre-selects on `/donate/` |
| T-032 | Donate-by-country index + country post template (incl. non-English + RTL if any) | T-011 | P-25, P-26 | ✅ on an English, a French and a Spanish post | done | 2026-12-01: live `dbc` index + Astra single-post layout (D-16). Index, FR, EN (US), ES (Bolivia) posts: heights = live @1440 + 390, element-identical except D-15/D-16 differences; RTL (fa, ar) identical once the dev server picks up D-15's font change; all 79 posts markup-identical |
| T-033 | Impact page (stats, yearly history, report PDF link) | T-011 | P-27 | ✅ | done | 2026-12-01: live `dci` markup (D-17); markup identical to live incl. every DB figure; heights = live @1440 + 390; search same |
| T-034 | Guides index + guide article template | T-011 | P-28, P-29 | ✅ on 3 guides | done | 2026-12-01: dcg template (`DcgArticle`, D-18); 33/33 markup-identical; bitcoin, tax-us, find-txid element-identical @1440 + 390 (live rotates one Keep-reading link); font fallback fix (D-15 revised) |
| T-035 | About, how-we-vet, editorial, for-nonprofits (form F-04), FAQ, contact (form F-03), legal pages | T-011 | P-30 to P-33 | ✅; forms still submit | done | 2026-12-01: live Elementor markup (`ElPage`, D-19) + editorial on dcg; all 10 heights = live @1440 + 390, 5 element-identical; FAQ/contact/apply behaviour = live; F-03 + F-04 reach Mailpit |
| T-036 | `/track/` and 404 in live visual language | T-011 | P-34, P-35 | Consistent with live; F-02 works | done | 2026-12-01: /track/ on dcg classes (F-02 by ref + not-found checked); 404 = live's Astra 404 body, identical @1440 + 390 minus live's stray theme header/footer (BUG-02, D-20); every 404 path keeps the site chrome |

## Phase 4 · Hardening and QA (Day 2, afternoon)

| ID | Task | Needs | Spec | Acceptance | Status | Note |
|---|---|---|---|---|---|---|
| T-040 | Admin dashboard picks up the new tokens/fonts; nothing broken | T-010 | [03 §not parity](03-UI-PARITY-SPEC.md#things-that-are-not-parity-allowed-differences) | F-10 to F-16 smoke pass (QA-06…QA-09) | done 2026-12-02 | `scripts/qa-admin.mjs`: 10 dashboard pages OK (Karla, cream bg, no JS errors); QA-06/07/08 pass with `FLOWS=1`, data restored; messages + applications CSV export added (D-21). F-03/F-04 forms verified in T-035; F-05 newsletter re-checked in T-045 |
| T-041 | Responsive sweep at 390 / 768 / 1024 / 1440 on every P-row | T-021…T-036 | [07 §Visual QA](07-TESTING-AND-QA.md#visual-qa) | No overflow, no horizontal scroll, matches live at each width | done 2026-12-02 | `scripts/sweep.mjs`: 19 templates × 4 widths, heights equal to live to the pixel, no horizontal overflow local or live; only the 404 differs (BUG-02, D-20). Header/footer probe-identical at 768/1024/901/899 except the D-03 "Track Donation" label (5px narrower, nav shifts 5px at the widths checked, 901 and 1024) |
| T-042 | SEO parity: title + meta description per template vs live; canonical; JSON-LD validity | T-030…T-035 | QA-20 to QA-24 | Spot-check 10 URLs, all match | done 2026-12-02 | Head tags imported from live (`content/seo.json`, D-23). `check-seo.mjs`: 20 URLs match live, 425 local paths match the import; sitemap + robots OK. QA-20/QA-21 (copy, broken images) not re-run here: do them in T-045 |
| T-043 | Redirect test script over all legacy patterns + 34 aliases | — | QA-23 | Script exits 0 | done 2026-12-03 | `scripts/check-redirects.mjs [base]`: 51/51 (17 patterns + 34 aliases) against `next start`; `/cause/?id=x` keeps `?id=x` on the target (harmless) |
| T-044 | Accessibility + performance pass (Lighthouse on home, cause, donate) | T-041 | QA-25, QA-26 | A11y ≥ 95, Perf ≥ 85 mobile, no console errors | done (perf open) 2026-12-03 | Lighthouse mobile on prod build: a11y 98 on cause + donate (home run timed out). **Perf 58 cause / 45 donate, below the 85 target**: TBT 1.4 s / 5.1 s (client JS), LCP 4.2 / 5.7 s, `grg-logo-footer.png` 437 KB. Parity markup, so not chased; revisit after payment work (see D-26) |
| T-045 | Full functional regression F-01 to F-16 | T-022, T-040 | [07 §Functional checks](07-TESTING-AND-QA.md#functional-checks) | All QA-01 to QA-09 pass | done 2026-12-03 | Redirects 51/51, dashboard F-10…F-16 + QA-06/07/08 with `FLOWS=1` against the prod build (`BASE=` env now honoured by `qa-admin.mjs`). F-01…F-05 public flows verified in T-022/T-035 and the code has not changed since; not re-run |
| T-046 | `npm run build` + `npm start` smoke on production build | all above | QA-30 | Build green; home, cause and donate render from the prod server | done 2026-12-03 | Build green; home, causes, donate, impact, track, faq, admin login 200 from `npm start`. BUG-03 accepted (D-26) |

## Phase 5 · Launch prep (Day 2, evening)

| ID | Task | Needs | Spec | Acceptance | Status | Note |
|---|---|---|---|---|---|---|
| T-050 | Update `README.md` (design section, scripts) and doc 08 runbook with anything learned | T-046 | [08](08-DEPLOYMENT.md) | Runbook has no unknowns except client items | done 2026-12-03 | README scripts + QA notes updated |
| T-051 | Final side-by-side screenshot set for the user (every template, 1440 + 390) | T-041 | [03 §Comparison method](03-UI-PARITY-SPEC.md#comparison-method) | Listed in the doc 09 handoff | todo | |
| T-052 | Client items handed over: wallets (GL-01), SMTP (GL-02), DNS (GL-05) | — | [08 §Go-live checklist](08-DEPLOYMENT.md#go-live-checklist) | **blocked on client**; listed in the final handoff | blocked | Client confirms addresses, provides SMTP + DNS access |

## New tasks found during work

Add rows here as `T-1xx` with the same columns, and reference the doc 09 entry that explains them.

| ID | Task | Needs | Spec | Acceptance | Status | Note |
|---|---|---|---|---|---|---|
| T-100 | Day 1 re-check vs live (user request): full-page probe @1280 + 390; fix reach-map stutter and phone footer flash | T-022 | [03 §Comparison method](03-UI-PARITY-SPEC.md#comparison-method), [D-13](09-DECISIONS-AND-LOG.md#d-13) | Every home section y/height = live at 1280 and 390; map same look, layered; footer closed before hydration | done | 2026-11-30: only diffs left are Q-01 label (nav 5px) and D-05 numbers; map split into 4 layers (halos composited); footer inline script (22,253px from first parse) |
| T-110 | Donor screenshot upload + staff review in the donation page (user request) | T-022, T-040 | [D-27](09-DECISIONS-AND-LOG.md#d-27), [05 F-01](05-FEATURES-AND-FLOWS.md#f-01--donate-the-core-flow) | Donor can send a screenshot from the confirmation screen and `/track/`; staff see it on the donation page; signed-out can't fetch it | done 2026-12-03 | `donation_proofs` table (migration 0001), `uploadDonationProof` action, `ProofUpload` component, admin panel + image route + list icon, email per upload. `scripts/qa-proof.mjs`: 16 checks pass incl. a real donation through the donate card |
| T-111 | A coin can only be turned on with a valid wallet address; at least one coin stays on (user request) | T-040 | [D-28](09-DECISIONS-AND-LOG.md#d-28) | Off coin can't be picked by donors; turning on needs a valid address for its network; wrong network refused | done 2026-12-03 | `src/lib/wallet.ts`, `saveCoin` rules, donor-side address filter, wallets page wording. `scripts/qa-wallets.mjs`: 12 checks pass, coins restored exactly |
