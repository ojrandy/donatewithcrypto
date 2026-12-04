import Link from "next/link";
import { and, asc, eq, ilike, or, type SQL } from "drizzle-orm";
import { Plus, Search } from "@/components/admin/icons";
import { getDb, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { PageTitle, Table, sp } from "@/components/admin/ui";
import { money, num } from "@/lib/format";

export default async function CausesAdmin({ searchParams }: PageProps<"/admin/causes">) {
  await requireAdmin();
  const params = await searchParams;
  const q = sp(params.q).trim();
  const cat = sp(params.cat);
  const C = schema.causes;
  const where: SQL[] = [];
  if (q) where.push(or(ilike(C.name, `%${q}%`), ilike(C.slug, `%${q}%`))!);
  if (cat) where.push(eq(C.categorySlug, cat));
  const db = await getDb();
  const [rows, cats, countries] = await Promise.all([
    db
      .select({ slug: C.slug, name: C.name, cat: C.categorySlug, country: C.countrySlug, total: C.totalRaised, donors: C.donors, yr: C.yearRaised, goal: C.yearGoal, published: C.published })
      .from(C)
      .where(where.length ? and(...where) : undefined)
      .orderBy(asc(C.name)),
    db.select().from(schema.categories).orderBy(asc(schema.categories.sort)),
    db.select({ slug: schema.countries.slug, name: schema.countries.name }).from(schema.countries),
  ]);
  const catName = new Map(cats.map((c) => [c.slug, c.name]));
  const countryName = new Map(countries.map((c) => [c.slug, c.name]));

  return (
    <>
      <PageTitle
        title="Causes"
        sub={`${rows.length} causes. Changes appear on the website immediately.`}
        actions={
          <Link href="/admin/causes/new/" className="btn btn-primary px-4 py-2.5 text-sm">
            <Plus size={16} /> New cause
          </Link>
        }
      />
      <form className="mb-4 flex flex-col gap-2 sm:flex-row" action="/admin/causes/">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input name="q" defaultValue={q} placeholder="Search by name or slug…" className="field py-2.5 pl-9 text-sm" />
        </div>
        <select name="cat" defaultValue={cat} className="field py-2.5 text-sm sm:w-64">
          <option value="">All categories</option>
          {cats.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <button className="btn btn-dark px-4 py-2.5 text-sm">Filter</button>
      </form>
      <Table head={["Cause", "Category", "Country", "Total raised", "Donors", "Year vs goal", "Status"]} empty={!rows.length}>
        {rows.map((c) => (
          <tr key={c.slug} className="hover:bg-paper">
            <td className="px-4 py-3">
              <Link href={`/admin/causes/${c.slug}/`} className="link">
                {c.name}
              </Link>
            </td>
            <td className="px-4 py-3 text-muted">{catName.get(c.cat)}</td>
            <td className="px-4 py-3 text-muted">{countryName.get(c.country)}</td>
            <td className="px-4 py-3 tabular">{money(c.total)}</td>
            <td className="px-4 py-3 tabular">{num(c.donors)}</td>
            <td className="px-4 py-3 tabular text-muted">
              {money(c.yr)} / {money(c.goal)}
            </td>
            <td className="px-4 py-3">
              {c.published ? <span className="text-success">Live</span> : <span className="text-muted">Hidden</span>}
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}
