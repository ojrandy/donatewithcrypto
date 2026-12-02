# 08 · Deployment

> **Docs:** [01 Brief](01-PROJECT-BRIEF.md) · [02 Architecture](02-ARCHITECTURE.md) · [03 UI parity](03-UI-PARITY-SPEC.md) · [04 Data](04-DATA-MODEL.md) · [05 Flows](05-FEATURES-AND-FLOWS.md) · [06 Tracker](06-PROJECT-TRACKER.md) · [07 QA](07-TESTING-AND-QA.md) · **08 Deploy** · [09 Decisions](09-DECISIONS-AND-LOG.md) · [CLAUDE.md](../CLAUDE.md)
>
> **Depends on:** release gate QA-30 in [07](07-TESTING-AND-QA.md#release-gate). **Feeds:** tracker T-050 and T-052; client blockers are listed in [09 §Open questions](09-DECISIONS-AND-LOG.md#open-questions).

Agents prepare everything up to the go-live switch. **Agents don't deploy, create hosting accounts, change DNS or enter production credentials.** The user does those steps; the runbook makes each one copy-and-paste.

## Environment variables

| Var | Required | Local value | Production |
|---|---|---|---|
| `DATABASE_URL` | yes (prod) | `postgres://donatecrypto:donatecrypto_dev@localhost:5433/donatecrypto` | Managed Postgres 14+ (Neon / Supabase / RDS / VPS) |
| `SESSION_SECRET` | yes | any 32+ random chars | fresh: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `NEXT_PUBLIC_SITE_URL` | yes | `http://localhost:3000` | `https://donatewithcrypto.co` (D-24) |
| `SMTP_HOST` / `SMTP_PORT` | yes (prod) | `localhost` / `1026` (Mailpit) | client webmail, e.g. `mail.donatecrypto.co` / `465` |
| `SMTP_USER` / `SMTP_PASS` | prod | — | client provides (GL-02) |
| `MAIL_FROM` | prod | — | `"DonatewithCrypto <info@donatewithcrypto.co>"` |
| `NOTIFY_EMAIL` | prod | — | `info@donatewithcrypto.co` (or the address the client names) |

Template: `.env.example`. Never commit real values.

## Option A · Vercel + Neon (recommended, fastest)

1. Create a Neon project → copy the pooled connection string.
2. From a local machine: `DATABASE_URL=<neon> npm run db:setup`, then `DATABASE_URL=<neon> npm run admin:create -- --email <staff> --name "<name>" --password "<long>"`.
3. Vercel → import the repo → framework Next.js → set every env var above for Production.
4. Deploy → open the `*.vercel.app` URL → run QA-01, QA-06 and QA-09 against it (use a real, tiny test donation only after GL-01).
5. Vercel → Domains → add `donatewithcrypto.co` and `www.donatewithcrypto.co` (www redirects to the apex) → the client updates DNS (GL-05).

## Option B · VPS (Node 20+)

```bash
npm ci && npm run build
DATABASE_URL=… npm run db:setup
pm2 start "npm start" --name donatecrypto     # or a systemd unit
# Caddy:  donatewithcrypto.co, www.donatewithcrypto.co { reverse_proxy localhost:3000 }
```

Postgres on the same box or managed. Back up daily (`pg_dump`).

## Go-live checklist

| ID | Item | Owner | Status |
|---|---|---|---|
| GL-01 | **Wallet addresses.** GRG confirms each of the 9 addresses in Dashboard → Wallets and sends a small test amount to each. Seeded addresses were copied from the old site. **Launch blocker.** | Client | ⛔ |
| GL-02 | SMTP credentials set; a test contact message arrives in the org inbox | Client + user | ⛔ |
| GL-03 | `SESSION_SECRET` fresh; dev admin removed; real staff accounts created | User | ⬜ |
| GL-04 | `NEXT_PUBLIC_SITE_URL=https://donatewithcrypto.co` | User | ⬜ |
| GL-05 | DNS: lower TTL to 300 a day before; point apex + www at the host; keep the old site at `old.donatecrypto.co` for ~1 week | Client | ⛔ |
| GL-06 | After the switch: QA-23 redirect script against production; submit `https://donatewithcrypto.co/sitemap.xml` in Search Console; watch 404s for a week | User | ⬜ |
| GL-07 | Headline totals in Dashboard → Settings match what GRG wants published (D-05) | Client | ⬜ |
| GL-08 | Final parity screenshots signed off by the user (T-051) | User | ⬜ |

## Rollback

DNS back to the old host (that's why the TTL is lowered). The DB is append-only for donations, so nothing is lost: export donations as CSV from the dashboard before rolling back.
