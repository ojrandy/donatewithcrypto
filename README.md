# DonateCrypto — website & dashboard

Rebuild of **donatecrypto.co** (the crypto giving program of Global Relief Group, a US 501(c)(3)).
It keeps the old site's content and URLs and adds a staff dashboard.
Donations, contact messages and nonprofit applications are saved to the database and also emailed to the organization's webmail.
No third-party APIs.

## Stack

| | |
|---|---|
| Framework | Next.js 16 (App Router, Cache Components, Server Actions), React 19, TypeScript |
| Styling | Tailwind CSS 4, with design tokens in `src/app/globals.css` |
| Database | PostgreSQL + Drizzle ORM. Local dev can use embedded PGlite with zero setup |
| Email | Nodemailer over the organization's own SMTP |
| Auth | Encrypted cookie sessions (iron-session) and bcrypt; dashboard only |

## Run it locally

```bash
npm install
npm run services:up                 # Docker: Postgres on :5433, Mailpit on :1026 (inbox UI http://localhost:8026)
cp .env.example .env.local          # then edit; a working local example is shown below
npm run db:setup                    # create tables and seed 280 causes, 79 countries, 9 coins
npm run admin:create -- --email you@example.org --name "Your Name" --password "a-long-password"
npm run dev                         # http://localhost:3000   ·   dashboard: /admin/
```

Local `.env.local`:

```
DATABASE_URL=postgres://donatecrypto:donatecrypto_dev@localhost:5433/donatecrypto
SESSION_SECRET=<32+ random chars>
NEXT_PUBLIC_SITE_URL=http://localhost:3000
SMTP_HOST=localhost
SMTP_PORT=1026
```

> Without `DATABASE_URL` the app falls back to an embedded PGlite database in `./.data`.
> PGlite allows only one process at a time, so stop `next dev` before running `db:*` scripts against it.
> Use Docker Postgres for anything beyond a quick look.

### QA scripts

```bash
npm run build && npx next start -p 3010        # production check (stop `next dev` first: memory)
node scripts/check-redirects.mjs http://localhost:3010     # QA-23: legacy patterns + 34 aliases
BASE=http://localhost:3010 FLOWS=1 node scripts/qa-admin.mjs   # dashboard + QA-06…08
node scripts/check-seo.mjs · check-parity.mjs · sweep.mjs · probe.mjs   # SEO / markup / responsive parity
```

Unknown URLs answer HTTP 200 with `noindex` (a Cache Components limit, D-26).

## How the site works

```
src/app/(site)/        public website (homepage, causes, countries, guides, FAQ, impact, donate, track…)
src/app/admin/         staff dashboard (login, donations, causes, wallets, inbox, settings, CSV export)
src/app/actions.ts     public server actions: donation, contact, application, newsletter
src/app/admin/actions.ts  dashboard server actions; every one calls requireAdmin()
src/lib/data.ts        cached database reads, tagged so dashboard edits refresh the site instantly
src/lib/content.ts     editorial content (guides, policies, country posts) from ./content
content/               content imported from the old WordPress site (JSON + sanitized HTML)
scripts/               content import, DB setup, admin user creation
```

**Donation flow.** The donor picks a cause, enters an amount, and optionally adds the 5% Amplify contribution. They choose a coin, see our wallet address and QR code, send the crypto, then paste the TXID. The TXID is validated per chain (pasted explorer URLs are accepted).

The donation is then saved as **Pending**, and two emails go out: a notification to `NOTIFY_EMAIL` and an acknowledgment to the donor if they gave an email. The donor gets a reference (`DC-XXXXXXXX`) and can check its status at `/track/`.

**Verifying a donation (staff).** Go to Dashboard → Donations → open one, then:
1. Click "Open in block explorer".
2. Check the recipient address and the network.
3. Enter the crypto amount received and its USD value.
4. Click **Confirm**.

Confirming adds the USD value to the cause total and the site-wide totals, refreshes the website, and emails the official tax receipt. The receipt includes the EIN, the date, the quantity of property, and the "no goods or services" statement. You can also mark a donation **Not verified**, optionally notifying the donor, or move it back to pending.

**Wallets.** One address per coin, edited under Dashboard → Wallets. Every change requires re-entering your password and triggers a security email to the organization inbox.

**Single source of truth for numbers.** Counts of causes, countries and coins are computed from the database. Headline totals live in Dashboard → Settings and grow automatically as donations are confirmed. The old site showed conflicting figures ($27.8M / $27.9M / "$25M+", 269 vs 280 partners); every page now reads from the same data.

## URLs and SEO

Every old URL keeps working:

| Old | New |
|---|---|
| `/cause/?id=slug` | `/cause/slug/` (301) |
| `/?cause=slug` | `/donate/?cause=slug` (301) |
| `/2026/08/20/donate-crypto-us-charities/` | `/donate-by-country/donate-crypto-us-charities/` (301) |
| 34 renamed cause slugs | 301 to their current slug |
| `/my-donations/` | `/track/` |
| All other pages | Same path, trailing slash kept |

Also included: Yoast SEO titles and descriptions carried over, `sitemap.xml`, `robots.txt`, and JSON-LD (NGO, FAQPage, Article, BreadcrumbList).

## Deploy

**Option A: Vercel and Neon (fastest).**
1. Create a Neon Postgres database. Run `DATABASE_URL=… npm run db:setup`, then `npm run admin:create -- …`.
2. Import the repo in Vercel and set the environment variables from `.env.example`.
3. Add the domain `donatecrypto.co` in Vercel, then update DNS (see the checklist below).

**Option B: any VPS with Node 20+.** Run `npm ci && npm run build && npm start` behind Nginx or Caddy with TLS, with Postgres on the same box or managed.

## Go-live checklist

- [ ] **Wallet addresses:** someone at Global Relief Group confirms each of the 9 addresses in Dashboard → Wallets, and a small test amount is sent to each. Seeded addresses were copied from the old site.
- [ ] SMTP credentials for the webmail are set (`SMTP_*`). Send a test contact message and confirm it arrives.
- [ ] `SESSION_SECRET` is set to a fresh random value; the dev admin is removed and real staff accounts are created.
- [ ] `NEXT_PUBLIC_SITE_URL=https://donatecrypto.co`
- [ ] Spot-check old URLs from Google Search Console after the DNS switch. Submit `https://donatecrypto.co/sitemap.xml`.
- [ ] Keep the old site reachable (for example on `old.donatecrypto.co`) for about a week as a fallback.
- [ ] Lower DNS TTL a day before the switch.

## Content

The content was imported from the live WordPress site (REST API plus rendered cause pages):
- 280 causes, 19 categories, 79 countries
- 32 guides, 79 country posts, legal pages, FAQ (28 questions)
- media files and the 2026 impact report PDF

To re-import:

```bash
npm run content:fetch    # downloads source pages into _source/ (gitignored)
npm run content:import   # writes ./content and ./public/media
npm run db:setup         # upserts categories and countries; existing causes are kept (use --force-causes to overwrite)
```

Causes are edited in the dashboard after launch. Guides and policies live in `content/pages/*.json`.

## Not in this release (phase 2)

- **Donor accounts** (login, saved causes, donation history) are replaced by reference/TXID tracking at `/track/`.
- **Monthly reminder emails:** monthly pledges are recorded with the donor's email, but no scheduler sends reminders yet.
- **Automatic on-chain verification:** staff verify with the explorer link, as before.
- **Cookie consent banner:** the site sets no analytics or advertising cookies; the only cookie is the staff session cookie.
