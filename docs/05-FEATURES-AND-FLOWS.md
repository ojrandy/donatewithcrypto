# 05 · Features & flows

> **Docs:** [01 Brief](01-PROJECT-BRIEF.md) · [02 Architecture](02-ARCHITECTURE.md) · [03 UI parity](03-UI-PARITY-SPEC.md) · [04 Data](04-DATA-MODEL.md) · **05 Flows** · [06 Tracker](06-PROJECT-TRACKER.md) · [07 QA](07-TESTING-AND-QA.md) · [08 Deploy](08-DEPLOYMENT.md) · [09 Decisions](09-DECISIONS-AND-LOG.md) · [CLAUDE.md](../CLAUDE.md)
>
> **Depends on:** [04](04-DATA-MODEL.md) (tables and tags) and [03](03-UI-PARITY-SPEC.md) (how each screen must look). **Feeds:** the functional checks in [07](07-TESTING-AND-QA.md#functional-checks) (each F-xx has a QA row).

Every flow below **already works** (tracker §Baseline). Reskinning (T-02x/T-03x) changes markup and CSS only. After touching a flow, re-run its steps.

## Route map

| Route | Source | Data | Parity row |
|---|---|---|---|
| `/` | `(site)/page.tsx` | stats, causes, categories, countries, home-copy, FAQ, related orgs | P-20 |
| `/donate/?cause=<slug>` | `(site)/donate/page.tsx` → `DonateWidget` | `getDonateData()` | P-21 |
| `/causes/` | `(site)/causes/page.tsx` → `CausesExplorer` | causes, categories, countries | P-22 |
| `/causes/<category>/` | `(site)/causes/[category]/page.tsx` | category page JSON + causes | P-23 |
| `/cause/<slug>/` | `(site)/cause/[slug]/page.tsx` | `getCause` | P-24 |
| `/donate-by-country/` and `/<slug>/` | `(site)/donate-by-country/…` → `CountriesExplorer` | countries + `content/posts` | P-25, P-26 |
| `/guides/` and `/<slug>/` | `(site)/guides/…` | `content/pages/guide-*` | P-28, P-29 |
| `/impact/` | `(site)/impact/page.tsx` | stats + `impact.json` | P-27 |
| `/faq/` `/contact/` `/for-nonprofits/` | dedicated pages | `faq.json`, forms | P-31, P-32, P-30 |
| `/<page>/` (about, how-we-vet-causes, editorial-policy, privacy-policy, terms-of-use, cookie-policy, accessibility) | `(site)/[page]/page.tsx` | `content/pages/page-*` | P-30, P-33 |
| `/track/?ref=` | `(site)/track/page.tsx` | donations (by reference or TXID) | P-34 |
| `/admin/**` | `admin/` | everything | — |
| `/sitemap.xml` `/robots.txt` | `sitemap.ts`, `robots.ts` | all slugs | QA-24 |

## Legacy URL redirects (in `next.config.ts`)

| Old | New | Code |
|---|---|---|
| `/cause/?id=<slug>` | `/cause/<slug>/` | 301 |
| `/?cause=<slug>` | `/donate/?cause=<slug>` | 301 |
| `/YYYY/MM/DD/<slug>/` | `/donate-by-country/<slug>/` | 301 |
| `/cause/<old-slug>/` (34 aliases) | `/cause/<new-slug>/` | 301 |
| `/my-donations/` | `/track/` | 301 |
| `/feed/` | `/guides/` | 301 |
| `/wp-admin/*`, `/wp-login.php` | `/admin/` | 307 |
| `/cause/` (no `id`) | `/causes/` | 301 |
| `/category/donate-by-country/` | `/donate-by-country/` | 301 |
| `/category/<other>/` | `/` | 301 |
| `/author/<slug>/` | `/about/` | 301 |
| `/sitemap_index.xml`, `/{page,post,category,author}-sitemap.xml` | `/sitemap.xml` | 301 |

"301" here means Next's `permanent: true`, which sends **308** (D-08).

Missing a live URL? Add it here **and** in `next.config.ts`, then add a row to QA-23.

## Public flows

### F-01 · Donate (the core flow)
1. The donor opens `/donate/` (optionally `?cause=<slug>`; cause pages and cards link here). The live site runs this flow inline on the homepage (`dc-flow`); match its look per P-21.
2. **Step 1: Cause.** Search or select from all published causes.
3. **Step 2: Amount.** USD amount (min $1), **One-time / Monthly**, optional **Amplify +5%** (the total shown includes it).
4. **Step 3: Coin.** One of 9 enabled coins. Show the network prominently (USDT = TRC-20).
5. **Step 4: Send.** Show our wallet address (copy button), a QR code and a network warning.
6. **Step 5: Confirm.** The donor pastes the TXID. Client and server both run `normalizeTxid` + `txidProblem` (`src/lib/txid.ts`):
   - accepts pasted explorer URLs and extracts the hash
   - `hex` 64 hex chars · `evm` `0x` + 64 hex (lower-cased) · `tron` 64 hex (optional `0x`) · `sol` base58, 80–90 chars
   - rejects our own wallet address pasted as a TXID
   - optional name, email and message. **Monthly requires an email.** Honeypot field `website`.
7. `submitDonation` (`src/app/actions.ts`): zod → `rateLimit("donation", 12/h)` → duplicate `(coin, txid)` check (error names the existing reference) → insert `pending` with snapshots of the cause name and address → emails (F-06).
8. Success screen: reference `DC-XXXXXXXX`, a link to `/track/?ref=`, and "add an email for your receipt" (`addReceiptEmail`) if none was given.

### F-02 · Track a donation (`/track/`)
Look up by reference or TXID. Shows status (Pending / Confirmed / Not verified), cause, amount, coin, date and an explorer link. No personal data beyond what the donor entered.

### F-03 · Contact (`/contact/`)
`submitContact`: name, email, topic (`contactTopics` in `site.ts`), message → `messages` row → notify email → success state.

### F-04 · Nonprofit application (`/for-nonprofits/`)
`submitApplication`: org name, country, registration, website, category, contact name, email, description → `applications` row → notify + acknowledgment emails.

### F-05 · Newsletter (footer and sections)
`subscribe`: email → `subscribers` (idempotent) → success message. No external list provider.

### F-06 · Emails (all via `sendMail` → org SMTP; local = Mailpit)
| Trigger | To | Subject |
|---|---|---|
| Donation submitted | `NOTIFY_EMAIL` | `New donation DC-…: $X in TICKER → Cause` |
| Donation submitted (if email) | donor | `We've received your donation confirmation (DC-…)` |
| Contact | `NOTIFY_EMAIL` | `[Contact] <topic> — <name>` |
| Application | org + applicant | `[Application] <org> (<country>)` / `We've received your DonateCrypto application` |
| Donation confirmed | donor | `Your official donation receipt (DC-…)`: EIN, date, crypto quantity, USD value, "No goods or services…" statement |
| Donation not verified (optional) | donor | `About your donation DC-…` |
| Wallet changed | org | `[Security] <coin> wallet changed by <admin>` |
| New admin user | org | `[Security] New dashboard user <email>` |

With no `SMTP_HOST`, emails are logged to the server console instead of sent.

## Dashboard flows (`/admin/`, all behind `requireAdmin()`)

| ID | Flow | Where | Effect |
|---|---|---|---|
| F-10 | Log in / log out | `/admin/login/` | iron-session cookie; rate-limited |
| F-11 | **Verify a donation** | Donations → open one | "Open in block explorer" → check address and network → enter crypto amount + USD value → **Confirm**: status `confirmed`, cause `total_raised`/`donors` += , `site_stats.totalDonated`/`donors` += , `updateTag(causes, stats)`, receipt emailed. **Not verified** (optional donor email) and **Reopen** reverse the counters. Resend receipt, admin note |
| F-12 | Edit cause | Causes → cause | Name, slug (old slug kept as alias), category, country, copy, story, partner, goal, published → `updateTag(causes, cause:<slug>)` |
| F-13 | Edit wallets | Wallets | Address, enabled. **Requires password re-entry**, sends security email, `updateTag(coins)` |
| F-14 | Inbox | Messages, Applications, Subscribers | Status changes, notes |
| F-15 | Headline stats, users, password | Settings | `saveStats` → `updateTag(stats)`; add admin (security email); change password |
| F-16 | CSV export | `/admin/export/<kind>/` | donations, messages, applications, subscribers |

## UX details to keep from the live site
- Pasting an explorer URL works (donors do this a lot).
- Network warnings on USDT/USDC (TRC-20 vs ERC-20) and BNB (BEP-20). Wrong-network help links to `/guides/sent-crypto-wrong-network/`.
- Copy-to-clipboard feedback on addresses and the reference.
- Every cause card and cause page has a Donate CTA that pre-selects the cause.
