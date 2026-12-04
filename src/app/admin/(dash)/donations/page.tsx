import Link from "next/link";
import { and, count, desc, eq, ilike, inArray, or, type SQL } from "drizzle-orm";
import { Download, Image as ImageIcon, Search } from "@/components/admin/icons";
import { getDb, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { PageTitle, Pager, StatusPill, Table, Tabs, sp } from "@/components/admin/ui";
import { dateTime, money2 } from "@/lib/format";

const PER_PAGE = 30;

export default async function DonationsPage({ searchParams }: PageProps<"/admin/donations">) {
  await requireAdmin();
  const params = await searchParams;
  const status = sp(params.status);
  const q = sp(params.q).trim();
  const page = Math.max(1, Number(sp(params.page)) || 1);
  const D = schema.donations;

  const where: SQL[] = [];
  if (["pending", "confirmed", "rejected"].includes(status)) where.push(eq(D.status, status as "pending"));
  if (q) {
    const like = `%${q}%`;
    where.push(or(ilike(D.reference, like), ilike(D.txid, like), ilike(D.causeName, like), ilike(D.email, like))!);
  }
  const cond = where.length ? and(...where) : undefined;

  const db = await getDb();
  const [rows, [{ n }], counts] = await Promise.all([
    db.select().from(D).where(cond).orderBy(desc(D.createdAt)).limit(PER_PAGE).offset((page - 1) * PER_PAGE),
    db.select({ n: count() }).from(D).where(cond),
    db.select({ status: D.status, n: count() }).from(D).groupBy(D.status),
  ]);
  const withProof = rows.length
    ? new Set((await db.selectDistinct({ id: schema.donationProofs.donationId }).from(schema.donationProofs).where(inArray(schema.donationProofs.donationId, rows.map((r) => r.id)))).map((r) => r.id))
    : new Set<string>();
  const c = Object.fromEntries(counts.map((r) => [r.status, r.n]));
  const total = counts.reduce((s, r) => s + r.n, 0);
  const qs = (o: Record<string, string | number>) => {
    const u = new URLSearchParams();
    const merged = { status, q, ...o };
    for (const [k, v] of Object.entries(merged)) if (v) u.set(k, String(v));
    const s = u.toString();
    return `/admin/donations/${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <PageTitle
        title="Donations"
        sub="Verify each transaction on the block explorer, then confirm it to update the cause total and email the receipt."
        actions={
          <>
            <a href="/admin/export/donations/" download className="btn btn-ghost px-4 py-2.5 text-sm">
            <Download size={16} /> Export CSV
          </a>
          </>
        }
      />
      <Tabs
        active={status || "all"}
        items={[
          { key: "all", label: "All", count: total, href: qs({ status: "", page: "" }) },
          { key: "pending", label: "Pending", count: c.pending ?? 0, href: qs({ status: "pending", page: "" }) },
          { key: "confirmed", label: "Confirmed", count: c.confirmed ?? 0, href: qs({ status: "confirmed", page: "" }) },
          { key: "rejected", label: "Not verified", count: c.rejected ?? 0, href: qs({ status: "rejected", page: "" }) },
        ]}
      />
      <form className="mb-4 flex gap-2" action="/admin/donations/">
        {status && <input type="hidden" name="status" value={status} />}
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input name="q" defaultValue={q} placeholder="Search reference, TXID, cause or email…" className="field py-2.5 pl-9 text-sm" />
        </div>
        <button className="btn btn-dark px-4 py-2.5 text-sm">Search</button>
      </form>
      <Table head={["Reference", "Cause", "Amount", "Coin", "Donor", "Status", "Submitted"]} empty={!rows.length}>
        {rows.map((d) => (
          <tr key={d.id} className="hover:bg-paper">
            <td className="px-4 py-3 font-mono">
              <Link href={`/admin/donations/${d.id}/`} className="link">
                {d.reference}
              </Link>
              {withProof.has(d.id) && (
                <span className="ml-2 inline-flex align-middle text-muted" title="Donor sent a screenshot">
                  <ImageIcon size={14} aria-label="Has a screenshot" />
                </span>
              )}
            </td>
            <td className="max-w-[240px] truncate px-4 py-3" title={d.causeName}>
              {d.causeName}
            </td>
            <td className="px-4 py-3 tabular">
              {money2(d.amountUsd)}
              {d.amplify && <span className="ml-1 text-xs text-amber-deep">+5%</span>}
              {d.frequency === "monthly" && <span className="ml-1 text-xs text-muted">monthly</span>}
            </td>
            <td className="px-4 py-3 uppercase">{d.coinKey}</td>
            <td className="max-w-[180px] truncate px-4 py-3 text-muted">{d.email ?? "anonymous"}</td>
            <td className="px-4 py-3">
              <StatusPill status={d.status} />
            </td>
            <td className="whitespace-nowrap px-4 py-3 text-muted">{dateTime(d.createdAt)}</td>
          </tr>
        ))}
      </Table>
      <Pager page={page} pages={Math.ceil(n / PER_PAGE)} total={n} perPage={PER_PAGE} href={(p) => qs({ page: p })} />
    </>
  );
}
