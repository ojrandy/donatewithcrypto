import Link from "next/link";
import { count, desc, eq, gte, sql, and } from "drizzle-orm";
import { ArrowRight, BadgeCheck, Clock, Globe2, Send } from "@/components/admin/icons";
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
  const since6m = new Date(new Date().getFullYear(), new Date().getMonth() - 5, 1);
  const [[pending], [confirmed30], [all30], [msgs], [apps], [subs], recent, [stats], topCauses, monthly] = await Promise.all([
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
    db
      .select({ m: sql<string>`to_char(date_trunc('month', ${D.confirmedAt}), 'YYYY-MM')`, usd: sql<string>`sum(${D.confirmedUsd})` })
      .from(D)
      .where(and(eq(D.status, "confirmed"), gte(D.confirmedAt, since6m)))
      .groupBy(sql`1`),
  ]);
  const byMonth = new Map(monthly.map((r) => [r.m, Number(r.usd)]));
  const bars = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(since6m.getFullYear(), since6m.getMonth() + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return { label: d.toLocaleString("en-US", { month: "short" }), usd: byMonth.get(key) ?? 0 };
  });
  const maxBar = Math.max(1, ...bars.map((b) => b.usd));
  const site = (stats?.value ?? {}) as { totalDonated?: number; donors?: number };

  const spark = bars.map((b) => Math.max(8, (b.usd / maxBar) * 100));

  return (
    <>
      <PageTitle title="Overview" sub="Donations, inbox and site health at a glance." />

      {/* Bento: four deliberately different shapes, all in the site palette */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 xl:grid-rows-[auto_auto]">
        {/* 1 · tall hero (navy) */}
        <Link
          href="/admin/donations/?status=pending"
          className="group relative overflow-hidden rounded-[28px] bg-[image:var(--grad-navy)] p-7 text-white shadow-card transition hover:-translate-y-0.5 sm:col-span-2 xl:row-span-2 xl:flex xl:flex-col xl:justify-between xl:p-8"
        >
          <svg aria-hidden="true" viewBox="0 0 200 200" className="pointer-events-none absolute -right-10 -top-10 h-64 w-64 text-white/[0.06]">
            <circle cx="100" cy="100" r="95" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="100" cy="100" r="68" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="100" cy="100" r="41" fill="currentColor" />
          </svg>
          <div className="relative flex items-center gap-2 text-sm font-semibold text-white/70">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-amber"><Clock size={19} /></span>
            Awaiting verification
          </div>
          <div className="relative mt-10 xl:mt-0">
            <p className="text-6xl font-extrabold tracking-tight tabular xl:text-7xl">{num(pending.n)}</p>
            <p className="mt-2 text-sm text-white/65">{money(pending.usd)} entered by donors, pending a block-explorer check</p>
            <span className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[image:var(--grad-amber)] px-4 py-2.5 text-sm font-bold text-navy transition group-hover:gap-3">
              Review queue <ArrowRight size={16} />
            </span>
          </div>
        </Link>

        {/* 2 · wide, with sparkline (amber) */}
        <Link
          href="/admin/donations/?status=confirmed"
          className="relative flex items-end justify-between gap-4 overflow-hidden rounded-[24px] bg-[image:var(--grad-amber)] p-6 text-navy shadow-card transition hover:-translate-y-0.5 sm:col-span-2 xl:col-span-2"
        >
          <div>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/45"><BadgeCheck size={19} /></span>
            <p className="mt-4 text-3xl font-extrabold tracking-tight tabular">{money(confirmed30.usd)}</p>
            <p className="mt-0.5 text-sm font-semibold">Confirmed · 30 days</p>
            <p className="text-xs text-navy/70">{num(confirmed30.n)} donations</p>
          </div>
          {maxBar > 1 ? (
            <div className="flex h-20 items-end gap-1.5" aria-hidden="true">
              {spark.map((h, i) => (
                <span key={i} className="w-3 rounded-t-md bg-navy/80" style={{ height: `${h}%`, opacity: 0.35 + i * 0.13 }} />
              ))}
            </div>
          ) : (
            <p className="max-w-[9rem] text-right text-xs font-medium text-navy/70">No confirmed donations yet this period</p>
          )}
        </Link>

        {/* 3 · compact, cream, asymmetric corner */}
        <Link
          href="/admin/donations/"
          className="rounded-[22px_22px_22px_6px] border border-line bg-[image:var(--grad-cream)] p-5 shadow-card transition hover:-translate-y-0.5"
        >
          <span className="grid h-9 w-9 place-items-center rounded-full bg-navy text-amber"><Send size={17} /></span>
          <p className="mt-4 text-2xl font-extrabold tracking-tight text-ink tabular">{num(all30.n)}</p>
          <p className="text-sm font-semibold text-ink-2">Submitted · 30 days</p>
          <p className="text-xs text-muted">all statuses</p>
        </Link>

        {/* 4 · compact, sage, pill-ish */}
        <Link
          href="/admin/settings/"
          className="rounded-[6px_28px_28px_28px] bg-[image:var(--grad-sage)] p-5 text-white shadow-card transition hover:-translate-y-0.5"
        >
          <span className="grid h-9 w-9 place-items-center rounded-full bg-white/25"><Globe2 size={17} /></span>
          <p className="mt-4 text-2xl font-extrabold tracking-tight tabular">{money(site.totalDonated ?? 0)}</p>
          <p className="text-sm font-semibold">All-time donated</p>
          <p className="text-xs text-white/80">{num(site.donors ?? 0)} donors · site total</p>
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <Panel title="Confirmed donations · last 6 months">
            {maxBar <= 1 && <p className="mb-3 text-sm text-muted">No confirmed donations in the last 6 months yet.</p>}
            <div className="flex h-44 items-end gap-3 sm:gap-5" role="img" aria-label="Confirmed donations per month">
              {bars.map((b) => (
                <div key={b.label} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                  <span className="text-[11px] font-semibold text-muted tabular">{b.usd ? money(b.usd) : ""}</span>
                  <div className={`w-full max-w-[44px] rounded-t-xl ${bars.indexOf(b) === bars.length - 1 ? "bg-[image:var(--grad-navy)]" : "bg-[image:var(--grad-amber)]"}`} style={{ height: `${Math.max(b.usd ? 4 : 2, (b.usd / maxBar) * 100)}%`, opacity: b.usd ? 1 : 0.15 }} />
                  <span className="text-xs text-muted">{b.label}</span>
                </div>
              ))}
            </div>
          </Panel>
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
        </div>
        <div className="min-w-0 space-y-6">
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
