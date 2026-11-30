import Link from "next/link";
import { count, desc, eq, gte, sql, and } from "drizzle-orm";
import { ArrowRight } from "lucide-react";
import { getDb, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { PageTitle, Panel, StatusPill, Table } from "@/components/admin/ui";
import { dateTime, money, money2, num } from "@/lib/format";

const daysAgo = (n: number) => new Date(Date.now() - n * 864e5);

export default async function Overview() {
  await requireAdmin();
  const db = await getDb();
  const since30 = daysAgo(30);
  const D = schema.donations;
  const [[pending], [confirmed30], [all30], [msgs], [apps], [subs], recent, [stats], topCauses] = await Promise.all([
    db.select({ n: count(), usd: sql<string>`coalesce(sum(${D.amountUsd}),0)` }).from(D).where(eq(D.status, "pending")),
    db
      .select({ n: count(), usd: sql<string>`coalesce(sum(${D.confirmedUsd}),0)` })
      .from(D)
      .where(and(eq(D.status, "confirmed"), gte(D.confirmedAt, since30))),
    db.select({ n: count() }).from(D).where(gte(D.createdAt, since30)),
    db.select({ n: count() }).from(schema.messages).where(eq(schema.messages.status, "new")),
    db.select({ n: count() }).from(schema.applications).where(eq(schema.applications.status, "new")),
    db.select({ n: count() }).from(schema.subscribers),
    db.select().from(D).orderBy(desc(D.createdAt)).limit(8),
    db.select().from(schema.settings).where(eq(schema.settings.key, "site_stats")),
    db
      .select({ name: D.causeName, slug: D.causeSlug, usd: sql<string>`sum(${D.confirmedUsd})`, n: count() })
      .from(D)
      .where(and(eq(D.status, "confirmed"), gte(D.confirmedAt, since30)))
      .groupBy(D.causeName, D.causeSlug)
      .orderBy(sql`sum(${D.confirmedUsd}) desc`)
      .limit(5),
  ]);
  const site = (stats?.value ?? {}) as { totalDonated?: number; donors?: number };

  const cards = [
    { label: "Awaiting verification", value: num(pending.n), sub: `${money(pending.usd)} entered by donors`, href: "/admin/donations/?status=pending", highlight: pending.n > 0 },
    { label: "Confirmed · last 30 days", value: money(confirmed30.usd), sub: `${num(confirmed30.n)} donations`, href: "/admin/donations/?status=confirmed" },
    { label: "Submitted · last 30 days", value: num(all30.n), sub: "all statuses", href: "/admin/donations/" },
    { label: "All-time donated (site)", value: money(site.totalDonated ?? 0), sub: `${num(site.donors ?? 0)} donors`, href: "/admin/settings/" },
  ];

  return (
    <>
      <PageTitle title="Overview" sub="Donations, inbox and site health at a glance." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <Link
            key={c.label}
            href={c.href}
            className={`rounded-2xl border p-5 transition hover:shadow-card ${c.highlight ? "border-amber bg-warn-bg" : "border-line bg-white"}`}
          >
            <p className="text-sm text-muted">{c.label}</p>
            <p className="mt-1 text-3xl font-bold text-ink tabular">{c.value}</p>
            <p className="mt-1 text-xs text-muted">{c.sub}</p>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_360px]">
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold text-ink">Latest donations</h2>
            <Link href="/admin/donations/" className="link inline-flex items-center gap-1 text-sm">
              All donations <ArrowRight size={14} />
            </Link>
          </div>
          <Table head={["Reference", "Cause", "Amount", "Coin", "Status", "Submitted"]} empty={!recent.length}>
            {recent.map((d) => (
              <tr key={d.id} className="hover:bg-paper">
                <td className="px-4 py-3 font-mono">
                  <Link href={`/admin/donations/${d.id}/`} className="link">
                    {d.reference}
                  </Link>
                </td>
                <td className="max-w-[260px] truncate px-4 py-3">{d.causeName}</td>
                <td className="px-4 py-3 tabular">{money2(d.amountUsd)}</td>
                <td className="px-4 py-3 uppercase">{d.coinKey}</td>
                <td className="px-4 py-3">
                  <StatusPill status={d.status} />
                </td>
                <td className="px-4 py-3 text-muted">{dateTime(d.createdAt)}</td>
              </tr>
            ))}
          </Table>
        </div>
        <div className="space-y-6">
          <Panel title="Inbox">
            <ul className="space-y-3 text-sm">
              <li className="flex justify-between">
                <Link href="/admin/messages/" className="link">
                  New messages
                </Link>
                <strong>{msgs.n}</strong>
              </li>
              <li className="flex justify-between">
                <Link href="/admin/applications/" className="link">
                  New nonprofit applications
                </Link>
                <strong>{apps.n}</strong>
              </li>
              <li className="flex justify-between">
                <Link href="/admin/subscribers/" className="link">
                  Newsletter subscribers
                </Link>
                <strong>{subs.n}</strong>
              </li>
            </ul>
          </Panel>
          <Panel title="Top causes · last 30 days">
            {topCauses.length ? (
              <ol className="space-y-2.5 text-sm">
                {topCauses.map((c) => (
                  <li key={c.slug} className="flex justify-between gap-3">
                    <span className="truncate">{c.name}</span>
                    <strong className="shrink-0 tabular">{money(c.usd)}</strong>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted">No confirmed donations in the last 30 days.</p>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
