@AGENTS.md

# DonateCrypto — instructions for every agent session

You are rebuilding **donatecrypto.co** (the crypto giving program of Global Relief Group, a US 501(c)(3)).
The client lost the WordPress source. We rebuild it in Next.js 16. The site keeps the **same content, the same URLs and the same look (pixel parity with the live site)** and adds a staff dashboard.

Deadline: **Day 1 = Mon 2026-11-30, Day 2 = Tue 2026-12-01.** Working prompts for both days are in [prompt.md](prompt.md).

## Start of every session (do this before anything else)

1. Read [docs/06-PROJECT-TRACKER.md](docs/06-PROJECT-TRACKER.md). It tells you what is done, in progress, blocked and next.
2. Read [docs/09-DECISIONS-AND-LOG.md](docs/09-DECISIONS-AND-LOG.md): the last session's handoff note, plus the decisions you must not re-open.
3. Open only the docs the next task links to. Every tracker task names the spec section it implements.
4. Check the environment: `docker ps` shows `donatecrypto-db` and `donatecrypto-mail`; `curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/` returns 200 (otherwise start `npm run dev` in the background).

## The docs (all interconnected; the tracker is the hub)

| # | Doc | Use it for |
|---|---|---|
| 01 | [Project brief](docs/01-PROJECT-BRIEF.md) | Goal, scope, what is in and out, success criteria |
| 02 | [Architecture](docs/02-ARCHITECTURE.md) | Stack, folders, rendering and caching model, Next 16 rules |
| 03 | [UI parity spec](docs/03-UI-PARITY-SPEC.md) | Design tokens, fonts, components, page-by-page parity checklist, browser comparison method |
| 04 | [Data model](docs/04-DATA-MODEL.md) | DB tables, content JSON, cache tags, seed data |
| 05 | [Features & flows](docs/05-FEATURES-AND-FLOWS.md) | Routes, donation flow, dashboard flows, emails, redirects |
| 06 | [Project tracker](docs/06-PROJECT-TRACKER.md) | **The work queue.** Task IDs, status, owner day, acceptance |
| 07 | [Testing & QA](docs/07-TESTING-AND-QA.md) | Definition of done, commands, visual QA protocol, test scripts |
| 08 | [Deployment](docs/08-DEPLOYMENT.md) | Env vars, hosting, go-live checklist, client blockers |
| 09 | [Decisions & log](docs/09-DECISIONS-AND-LOG.md) | Decision records (D-xx), open questions (Q-xx), session log |

IDs are shared across docs: tasks `T-xxx` (tracker), decisions `D-xx` and questions `Q-xx` (doc 09), parity items `P-xx` (doc 03), flows `F-xx` (doc 05), checks `QA-xx` (doc 07), go-live items `GL-xx` (doc 08). Cite them by ID when you write in any doc or commit.

## End of every task (the loop)

1. Meet the task's acceptance criteria and the definition of done ([docs/07](docs/07-TESTING-AND-QA.md#definition-of-done)).
2. `npm run typecheck` and `npm run lint` pass. For UI tasks, run the visual comparison in [docs/03 §Comparison method](docs/03-UI-PARITY-SPEC.md#comparison-method) at 1440px and 390px.
3. Update the tracker row (status, date, a one-line note). If you made a choice that a later agent could question, add a `D-xx` to doc 09.
4. Commit locally: `git add -A && git commit -m "T-xxx: <what changed>"`. Never push; the user pushes.
5. Take the next `todo` task in tracker order. Don't stop to ask unless the task is `blocked` on the client or a `Q-xx` must be answered first. Otherwise use the documented default and log it.

## End of every session

Append a handoff entry to the session log in doc 09: what you finished, what is half-done (file plus next step), and any surprises. The next session starts cold from that note.

## Commands

```bash
npm run services:up        # Docker: Postgres :5433, Mailpit SMTP :1026, inbox UI http://localhost:8026
npm run dev                # http://localhost:3000   dashboard: /admin/
npm run typecheck          # tsc --noEmit
npm run lint               # eslint
npm run build              # production build (must pass before Day 2 ends)
npm run db:setup           # create tables and seed (idempotent; --force-causes overwrites causes)
npm run admin:create -- --email dev@donatecrypto.test --name "Dev Admin" --password "<16+ chars>"
node scripts/extract-source-css.mjs   # regenerate _source/css/*.inline.css from the saved live pages
```

## Hard rules

- **Next.js 16 is not the Next.js you remember.** Before using any Next API you haven't used in this repo, read the guide in `node_modules/next/dist/docs/`. The repo uses `cacheComponents`, `"use cache"`, `cacheTag`/`updateTag`, typed `PageProps`/`LayoutProps` globals and `trailingSlash: true`. Copy patterns from existing files.
- **Parity beats taste.** The reference is the live site at https://donatecrypto.co and the saved copies in `_source/html/` and `_source/css/`. Don't "improve" the design. If the live site has a bug, copy it only when fixing it would change the look; log the bug in doc 09.
- **Keep the working logic.** The donation flow, TXID validation, dashboard, emails and caching already work (tracker §Baseline). Reskinning must not break them. Re-run F-01 to F-05 from doc 05 after touching the donate widget, forms or dashboard.
- **Single source of truth for numbers.** Counts and totals come from the DB (`getSiteStats()`); never hard-code "$27.9M" or "280" in JSX.
- **Content comes from data**: DB (causes, countries, coins) and `content/*.json` (pages, guides, posts, FAQ). Don't paste copy into components unless the live site has it hard-coded on the homepage (`src/lib/home-copy.ts`).
- **No third-party APIs or trackers.** Email goes over the org's SMTP only. No analytics scripts.
- **Wallet addresses** live only in the `coins` table. Never change them in code or seed data without the user telling you to (launch blocker GL-01).
- **Secrets**: never commit `.env.local`. Dev credentials live in `.env.local` and the seed scripts, not in docs or chat.
- **Don't touch other projects' Docker containers** (`handyman-postgres`, `mailpit` on :1025, `alluvi-db`). Ours are prefixed `donatecrypto-`.
- **PGlite fallback** is single-process: with no `DATABASE_URL`, stop `next dev` before running `db:*` scripts. Prefer Docker Postgres.
- Phase-2 items (donor accounts, reminder emails, automatic on-chain verification) stay out unless the user asks. See doc 01 §Out of scope.

## Code conventions

- TypeScript strict, server components by default, `"use client"` only for interactivity (donate widget, explorers, mobile nav, forms).
- Server actions: public ones in `src/app/actions.ts`, dashboard ones in `src/app/admin/actions.ts`. Every admin action starts with `requireAdmin()`. Validate input with zod. Rate-limit public actions with `rateLimit()`.
- Any mutation that changes public data calls `updateTag()` with a tag from `TAGS` in `src/lib/data.ts`.
- Styling: the public site uses the ported `dc-*` stylesheet (D-02, doc 03). Use Tailwind for layout glue and for the admin dashboard. Colors come only from tokens; no raw hex in components.
- Images use `next/image` with explicit sizes. Assets live in `public/brand`, `public/coins` and `public/media`.
- Keep trailing slashes on every internal link (`/causes/`, not `/causes`).
