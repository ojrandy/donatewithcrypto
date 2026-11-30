# 04 · Data model

> **Docs:** [01 Brief](01-PROJECT-BRIEF.md) · [02 Architecture](02-ARCHITECTURE.md) · [03 UI parity](03-UI-PARITY-SPEC.md) · **04 Data** · [05 Flows](05-FEATURES-AND-FLOWS.md) · [06 Tracker](06-PROJECT-TRACKER.md) · [07 QA](07-TESTING-AND-QA.md) · [08 Deploy](08-DEPLOYMENT.md) · [09 Decisions](09-DECISIONS-AND-LOG.md) · [CLAUDE.md](../CLAUDE.md)
>
> **Depends on:** [02](02-ARCHITECTURE.md) (Drizzle + Postgres, caching model). **Feeds:** [05](05-FEATURES-AND-FLOWS.md) (what each flow reads and writes) and [08](08-DEPLOYMENT.md) (seeding production).

Source of truth: `src/lib/db/schema.ts`. If you change the schema, run `npm run db:generate`, commit the new file in `drizzle/`, update this doc and log a `D-xx`.

## Where each kind of data lives

| Data | Store | Edited by | Read via |
|---|---|---|---|
| Causes, categories, countries, aliases | Postgres (seeded from `content/*.json`) | Dashboard → Causes | `getCauseSummaries`, `getCause`, `getCategories`, `getCountries` |
| Coins + wallet addresses | Postgres `coins` | Dashboard → Wallets (password + security email) | `getCoins`, `getDonateData` |
| Headline stats | Postgres `settings.site_stats` | Dashboard → Settings, plus auto-increment on confirm | `getSiteStats` |
| Donations, messages, applications, subscribers | Postgres | Public forms → staff in dashboard | admin pages |
| Guides, policies, about, category intros, country posts, FAQ, impact history, related orgs | `content/**/*.json` (static, in git) | Developers (edit the JSON) | `src/lib/content.ts` |
| Homepage hard-coded copy | `src/lib/home-copy.ts` | Developers | home page |
| Org facts, nav menus | `src/lib/site.ts` | Developers | header, footer, JSON-LD |

## Tables

### Content
| Table | Key columns | Notes |
|---|---|---|
| `categories` | `slug` PK, `name`, `short_desc`, `icon` (inner SVG), `sort` | 19 rows |
| `countries` | `slug` PK, `name`, `region`, `summary`, `guide_slug`, `guide_title`, `image`, `distributed` (USD) | 79 rows. `guide_slug` links to the country post |
| `causes` | `slug` PK, `name`, `category_slug` FK, `country_slug` FK, `short_desc`, `story` jsonb `[{heading, paragraphs[]}]`, `funds` jsonb `string[]`, `partner` jsonb, `verified_on`, `total_raised`, `donors`, `year_raised`, `year_goal`, `published`, `updated_at` | 280 rows. `total_raised`/`donors` grow on confirm |
| `cause_aliases` | `old_slug` PK → `slug` | 34 renamed slugs; also emitted as 301s from `content/aliases.json` in `next.config.ts` |

### Payments
| Table | Key columns | Notes |
|---|---|---|
| `coins` | `key` PK (`btc eth usdt usdc xrp sol bnb trx doge`), `label`, `ticker`, `network`, `network_full`, `tx_format` (`hex/evm/tron/sol`), `address`, `explorer` (tx URL prefix), `color`, `sort`, `enabled` | 9 rows. **Addresses copied from the live site and unconfirmed: GL-01** |
| `donations` | `id` uuid, `reference` unique (`DC-XXXXXXXX`), `cause_slug`, `cause_name` (snapshot), `amount_usd`, `amplify` (5% add-on), `frequency` (`one_time`/`monthly`), `coin_key`, `address` (snapshot), `txid`, `email`, `name`, `message`, `status` (`pending/confirmed/rejected`), `crypto_amount`, `confirmed_usd`, `admin_note`, `receipt_sent_at`, `confirmed_at`, `created_at` | Unique `(coin_key, txid)` blocks double claims |

### Inbox
| Table | Notes |
|---|---|
| `messages` | Contact form. `status`: `new/replied/archived` |
| `applications` | For-nonprofits form. `status`: `new/reviewing/approved/declined`, `admin_note` |
| `subscribers` | Newsletter emails (PK `email`) |

### Admin
| Table | Notes |
|---|---|
| `settings` | `key` PK, `value` jsonb. `site_stats` = `{ totalDonated, donors, grants, feePercent, coins, causes, countries, categories, sinceYear, foundedYear, updated }` |
| `admin_users` | `email` unique, `name`, `password_hash` (bcrypt) |
| `rate_limits` | Fixed-window counters for public actions |

## Derived numbers (D-05)

`getSiteStats()` merges `settings.site_stats` with **live counts** (causes, countries, categories, enabled coins) from the DB. Every page shows the same figures.
The old site showed conflicting totals ($27.8M / $27.9M / "$25M+", 269 vs 280 partners). Never hard-code a number in JSX.

## Cache tags

| Tag | Set by (reader) | Invalidated by (`updateTag`) |
|---|---|---|
| `causes` | `getCategories`, `getCountries`, `getCauseSummaries`, `getCause`, `getSiteStats`, `getDonateData` | confirm/reject/reopen donation, `saveCause` |
| `cause:<slug>` | `getCause` | `saveCause` (old and new slug) |
| `coins` | `getCoins`, `getDonateData` | `saveCoin` |
| `stats` | `getSiteStats` | confirm/reject/reopen donation, `saveStats` |
| `countries` | `getCountries` | (reserved: add an `updateTag` here if a country editor is built) |

A new reader needs a tag. A new mutation must call `updateTag` for every tag whose data it changes, or the public site will show stale data until the next deploy.

## Content JSON (`content/`)

| File | Shape / count |
|---|---|
| `causes.json`, `categories.json`, `countries.json`, `coins.json` | DB seed (see tables) |
| `aliases.json` | `{ oldSlug: newSlug }` (34) |
| `site-stats.json` | Seed for `settings.site_stats` |
| `pages/page-*.json` (13) | About, FAQ, policies, for-nonprofits…: `{ kind, slug, hero:{title,eyebrow,lede,updated}, html, seo }` |
| `pages/category-*.json` (19) | Category page intros |
| `pages/guide-*.json` (32) | Guides |
| `posts/*.json` (79) | Country posts (multi-language; `localLang`, `localDir` in country meta) |
| `faq.json` | `FaqGroup[]` (28 Qs) |
| `impact.json`, `related-orgs.json`, `live-extra.json` | Impact history, related organisations, extra live data |

Regenerate from the live site: `npm run content:fetch && npm run content:import && npm run db:setup` (causes keep dashboard edits unless `--force-causes`).

## Seeding

`npm run db:setup` (`scripts/db-setup.ts`) applies migrations and upserts categories and countries. It inserts causes only if missing, and inserts coins and `site_stats` only if missing. **It never overwrites wallet addresses or stats that already exist.**
Dev admin: `npm run admin:create -- …`. Record the dev credentials in `.env.local` comments, never in docs.
