/**
 * Applies migrations and seeds reference content from ./content.
 *   npm run db:setup            → migrate + seed (upsert; never touches donations/inbox)
 *   npm run db:setup -- --no-seed
 *
 * Seeding upserts causes/countries/categories, but by default does NOT overwrite
 * wallet addresses or site stats that already exist (those are edited in the dashboard).
 */
import fs from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { createDb, schema } from "../src/lib/db/client";

const root = path.resolve(__dirname, "..");
const read = <T>(f: string): T => JSON.parse(fs.readFileSync(path.join(root, "content", f), "utf8"));

async function main() {
  const { db, kind, close } = await createDb();
  console.log(`Database: ${kind}`);

  if (kind === "pglite") {
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    await migrate(db as never, { migrationsFolder: path.join(root, "drizzle") });
  } else {
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    await migrate(db as never, { migrationsFolder: path.join(root, "drizzle") });
  }
  console.log("Migrations applied.");

  if (process.argv.includes("--no-seed")) return close();

  type Cat = { slug: string; name: string; shortDesc: string; icon: string; sort: number };
  type Country = {
    slug: string; name: string; region: string; summary: string; guideSlug: string | null;
    guideTitle: string | null; image: string | null; distributed: number;
  };
  type Cause = typeof schema.causes.$inferInsert;
  type Coin = typeof schema.coins.$inferInsert;

  const cats = read<Cat[]>("categories.json");
  for (const c of cats) {
    await db.insert(schema.categories).values(c).onConflictDoUpdate({
      target: schema.categories.slug,
      set: { name: c.name, shortDesc: c.shortDesc, icon: c.icon, sort: c.sort },
    });
  }

  const countries = read<Country[]>("countries.json");
  for (const c of countries) {
    const row = {
      slug: c.slug, name: c.name, region: c.region, summary: c.summary, guideSlug: c.guideSlug,
      guideTitle: c.guideTitle, image: c.image, distributed: c.distributed,
    };
    await db.insert(schema.countries).values(row).onConflictDoUpdate({ target: schema.countries.slug, set: row });
  }

  const causes = read<Cause[]>("causes.json");
  const force = process.argv.includes("--force-causes");
  for (const c of causes) {
    const q = db.insert(schema.causes).values(c);
    // Causes are edited in the dashboard after launch; only overwrite with --force-causes.
    if (force) await q.onConflictDoUpdate({ target: schema.causes.slug, set: { ...c, updatedAt: new Date() } });
    else await q.onConflictDoNothing();
  }

  const aliases = read<Record<string, string>>("aliases.json");
  for (const [oldSlug, slug] of Object.entries(aliases)) {
    await db.insert(schema.causeAliases).values({ oldSlug, slug }).onConflictDoNothing();
  }

  const coins = read<Coin[]>("coins.json");
  for (const c of coins) await db.insert(schema.coins).values(c).onConflictDoNothing();

  const stats = read<Record<string, unknown>>("site-stats.json");
  await db.insert(schema.settings).values({ key: "site_stats", value: stats }).onConflictDoNothing();

  const [{ n }] = await db.execute<{ n: number }>(sql`select count(*)::int as n from causes`).then((r) =>
    "rows" in (r as object) ? (r as unknown as { rows: { n: number }[] }).rows : (r as unknown as { n: number }[]),
  );
  console.log(`Seeded: ${cats.length} categories, ${countries.length} countries, ${n} causes, ${coins.length} coins.`);
  await close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
