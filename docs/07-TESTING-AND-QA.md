# 07 · Testing & QA

> **Docs:** [01 Brief](01-PROJECT-BRIEF.md) · [02 Architecture](02-ARCHITECTURE.md) · [03 UI parity](03-UI-PARITY-SPEC.md) · [04 Data](04-DATA-MODEL.md) · [05 Flows](05-FEATURES-AND-FLOWS.md) · [06 Tracker](06-PROJECT-TRACKER.md) · **07 QA** · [08 Deploy](08-DEPLOYMENT.md) · [09 Decisions](09-DECISIONS-AND-LOG.md) · [CLAUDE.md](../CLAUDE.md)
>
> **Depends on:** flows in [05](05-FEATURES-AND-FLOWS.md) and parity rows in [03](03-UI-PARITY-SPEC.md). **Feeds:** acceptance criteria in [06](06-PROJECT-TRACKER.md) and the release gate in [08](08-DEPLOYMENT.md).

## Definition of done

A task is `done` only when **all** of these hold:
1. Its acceptance criteria in the tracker are met.
2. `npm run typecheck` and `npm run lint` pass with zero errors.
3. UI tasks: the [comparison method](03-UI-PARITY-SPEC.md#comparison-method) has been run at **1440px and 390px**, the probe output matches, and the P-row is ✅.
4. Flows it touched still pass (the QA-0x rows below).
5. No new browser console errors or hydration warnings on the pages it touched.
6. Tracker row updated, any decision logged in doc 09, committed (`T-xxx: …`).

## Commands

```bash
npm run services:up                          # Postgres :5433 + Mailpit :1026 / UI :8026
docker ps --format "{{.Names}} {{.Status}}" | grep donatecrypto
npm run dev                                  # run in background; http://localhost:3000
npm run typecheck && npm run lint
npm run build && npm start                   # production check (QA-30); stop dev first if using PGlite
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/
```

Mailpit inbox: http://localhost:8026 (API: `GET http://localhost:8026/api/v1/messages`).

## Functional checks

Run them in the browser (Claude-in-Chrome) against `http://localhost:3000`. Use made-up test data and a fake TXID that is valid in format (e.g. `0x` + 64 hex chars for ETH). The local DB and Mailpit are test systems; never run these against production.

| ID | Flow | Steps | Pass when |
|---|---|---|---|
| QA-01 | F-01 donate, happy path | `/donate/?cause=<any>` → $50 → ETH → paste a valid-format TXID → email `qa@donatecrypto.test` → submit | Reference `DC-…` shown; row `pending` in `/admin/donations/`; 2 emails in Mailpit |
| QA-02 | F-01 validation | Wrong-format TXID; our own wallet address as TXID; monthly without email; amount 0 | Each shows the specific error from `txid.ts` / zod, inline, in the live error style |
| QA-03 | F-01 duplicate | Re-submit the QA-01 TXID | Error names the existing reference |
| QA-04 | F-01 explorer URL paste | Paste `https://etherscan.io/tx/0x…` | Accepted; the hash is stored |
| QA-05 | F-02 track | `/track/` with the QA-01 reference, then with its TXID | Status Pending shown both ways |
| QA-06 | F-11 confirm | Admin → open QA-01 → enter amount and USD → Confirm | Status confirmed; cause total and homepage total increase **without a redeploy**; receipt in Mailpit has EIN and the "no goods or services" line |
| QA-07 | F-11 reject/reopen | Not verified → Reopen | Counters go back to where they were |
| QA-08 | F-12/F-13 | Edit a cause name; change a wallet (password required) then change it back | Public page updates immediately; security email sent; **wallet restored to its original value** |
| QA-09 | F-03/F-04/F-05/F-16 | Submit contact, application, newsletter; export CSVs | Rows in the dashboard, emails in Mailpit, CSVs download with headers |

Dashboard automation (D-21): `node scripts/qa-admin.mjs` logs in with the dev admin from `.env.local`, opens every dashboard page (h1, font, JS errors) and fetches the four CSV exports (read-only). `FLOWS=1 node scripts/qa-admin.mjs` also runs QA-06/07 on the first pending donation (confirm → public cause page and receipt mail → reopen → totals back) and QA-08 (cause rename and a wallet change, both restored and checked). `REOPEN=<donation id>` puts a donation left confirmed back to pending.

## Visual QA

| ID | Check | How |
|---|---|---|
| QA-10 | Every P-row in [03](03-UI-PARITY-SPEC.md#page-parity-checklist) at 1440×900 | Side-by-side screenshots + style probe |
| QA-11 | Every P-row at 390×844 | Same |
| QA-12 | 768 and 1024 widths (tablet; Astra switches at 921/922px) | `node scripts/sweep.mjs [labels] [widths]`: one URL per template, live vs local at 390/768/1024/1440, document height (±1%) and horizontal overflow; exit 0. Then `probe.mjs … .dch-root 768 1024 901 899` for the header |
| QA-13 | Interactive states | Nav hover, dropdowns, mobile menu, FAQ open, buttons hover/focus, donate steps, form errors |
| QA-14 | Home document height within 5% of live (~15,150px @1440) | `document.body.scrollHeight` in both tabs |
| QA-15 | Fonts load with no FOUT or layout shift; no Fraunces left | DevTools / probe `fontFamily` |
| QA-16 | Template markup equals the saved live pages: dcg pages (causes index, 19 categories; guides in T-034) and all 280 causes | `node scripts/check-parity.mjs dcg [prefix…]`, `… cause [slug…]`, `… dbc`, `… impact`, `… el [slug…]` and `… post [slug…]` exit 0 (needs `npm run dev`). Then geometry on at least 3 pages with `node scripts/probe.mjs <live> <local> <selector> 1440 390` (D-14, D-15) |

## Content & SEO

| ID | Check | Pass when |
|---|---|---|
| QA-20 | Copy parity on home + 3 causes + 3 guides | Headings and paragraphs match the live text |
| QA-21 | Images: same image in every slot, alt text present | No broken images (`[...document.images].filter(i => !i.naturalWidth)` is empty) |
| QA-22 | `<title>` + meta description match live (Yoast values) on 10 URLs | Exact match, except D-05 numbers |
| QA-23 | Redirects (T-043) | Script below exits 0 |
| QA-24 | `sitemap.xml` lists all public URLs with trailing slashes; `robots.txt` disallows `/admin/` | Manual check |
| QA-25 | Accessibility | Lighthouse a11y ≥ 95 on home, cause, donate; keyboard can complete the donate flow |
| QA-26 | Performance | Lighthouse mobile perf ≥ 85 on home; hero banner uses `next/image` with `priority` |

### Redirect test (T-043)

Save as `scripts/check-redirects.mjs`. Run it with `node scripts/check-redirects.mjs http://localhost:3000`.

```js
import aliases from "../content/aliases.json" with { type: "json" };
const base = process.argv[2] ?? "http://localhost:3000";
const cases = [
  ["/cause/?id=adult-literacy-network", "/cause/adult-literacy-network/"],
  ["/?cause=adult-literacy-network", "/donate/?cause=adult-literacy-network"],
  ["/2026/08/20/donate-crypto-us-charities/", "/donate-by-country/donate-crypto-us-charities/"],
  ["/my-donations/", "/track/"],
  ...Object.entries(aliases).map(([a, b]) => [`/cause/${a}/`, `/cause/${b}/`]),
];
let fail = 0;
for (const [from, to] of cases) {
  const r = await fetch(base + from, { redirect: "manual" });
  const loc = (r.headers.get("location") ?? "").replace(base, "");
  if (![301, 308].includes(r.status) || loc !== to) { fail++; console.log("FAIL", from, r.status, loc, "expected", to); }
}
console.log(`${cases.length - fail}/${cases.length} ok`); process.exit(fail ? 1 : 0);
```


## Release gate

| ID | Check |
|---|---|
| QA-30 | `npm run build` succeeds against Docker Postgres; `npm start` serves home, a cause, donate and admin login with 200 |

Everything from QA-01 to QA-30 passes → T-046 done → [08](08-DEPLOYMENT.md) runbook.

## Bug log

Log bugs here as `BUG-nn | page | what | found in task | fixed in task`. Cross-link decisions in doc 09.

| ID | Page | What | Found | Fixed |
|---|---|---|---|---|
| BUG-02 | 404 (live) | Live's 404 prints Astra's stock theme header (540px blue band: big logo, placeholder menu `#services` `#about` `#reviews` `#whyus` `#contact`, social icons to `#`) and a second footer "Powered by Astra WordPress Theme", because the 404 template doesn't get the header/footer-disabled settings the real pages have. **Not copied** (dead links); ours shows live's 404 body only (D-20). Client can fix live in Astra → Customizer → 404 page / Header Builder. | T-036 | not copied |
| BUG-01 | donate flow | Our own ETH/BNB/USDC wallet address pasted as the TXID got the generic format error instead of "That's our wallet address": `normalizeTxid` lower-cases EVM input, the address is a mixed-case checksum. Now compared case-insensitively in `src/lib/txid.ts` (client + server) | T-022 (QA-02) | T-022 |
