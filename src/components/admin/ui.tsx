import Link from "next/link";
import { cx } from "@/lib/format";
import { ChevronLeft, ChevronRight } from "./icons";

export function PageTitle({ title, sub, actions }: { title: string; sub?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, children, className, actions }: { title?: string; children: React.ReactNode; className?: string; actions?: React.ReactNode }) {
  return (
    <section className={cx("rounded-2xl border border-line bg-white shadow-card", className)}>
      {title && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <h2 className="font-bold text-ink">{title}</h2>
          {actions}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

const STATUS: Record<string, string> = {
  pending: "bg-warn-bg text-warn",
  confirmed: "bg-success-bg text-success",
  rejected: "bg-danger-bg text-danger",
  new: "bg-navy/10 text-navy",
  reviewing: "bg-warn-bg text-warn",
  approved: "bg-success-bg text-success",
  declined: "bg-danger-bg text-danger",
  replied: "bg-success-bg text-success",
  archived: "bg-sand text-muted",
};
const LABEL: Record<string, string> = { rejected: "not verified" };

export function StatusPill({ status }: { status: string }) {
  return (
    <span className={cx("inline-flex rounded-full px-2.5 py-1 text-xs font-bold capitalize", STATUS[status] ?? "bg-sand text-muted")}>
      {LABEL[status] ?? status}
    </span>
  );
}

export function Tabs({ items, active }: { items: { href: string; label: string; count?: number; key: string }[]; active: string }) {
  return (
    <div className="mb-5 flex flex-wrap gap-2">
      {items.map((t) => (
        <Link key={t.key} href={t.href} className="chip" data-active={t.key === active}>
          {t.label}
          {t.count !== undefined && <span className="opacity-60">{t.count}</span>}
        </Link>
      ))}
    </div>
  );
}

export function Table({ head, children, empty }: { head: string[]; children: React.ReactNode; empty?: boolean }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white shadow-card">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="border-b border-line bg-paper text-[0.7rem] uppercase tracking-wider text-muted">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-4 py-3 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
      {empty && <p className="p-8 text-center text-muted">Nothing here yet.</p>}
    </div>
  );
}

export function Pager({
  page,
  pages,
  href,
  total,
  perPage,
}: {
  page: number;
  pages: number;
  href: (p: number) => string;
  total?: number;
  perPage?: number;
}) {
  if (pages <= 1) return null;
  // windowed list: 1 … 4 5 [6] 7 8 … 20
  const set = new Set([1, pages, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((n) => set.add(n));
  if (page >= pages - 2) [pages - 1, pages - 2, pages - 3].forEach((n) => set.add(n));
  const nums = [...set].filter((n) => n >= 1 && n <= pages).sort((x, y) => x - y);
  const items: (number | "gap")[] = [];
  nums.forEach((n, i) => {
    if (i && n - nums[i - 1] > 1) items.push("gap");
    items.push(n);
  });
  const base = "grid h-9 min-w-9 place-items-center rounded-xl px-2 text-sm font-semibold transition";
  const from = total && perPage ? (page - 1) * perPage + 1 : 0;
  const to = total && perPage ? Math.min(total, page * perPage) : 0;
  return (
    <nav aria-label="Pagination" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white px-4 py-3 shadow-card">
      <p className="text-sm text-muted">
        {total ? (
          <>
            Showing <strong className="text-ink">{from}–{to}</strong> of <strong className="text-ink">{total}</strong>
          </>
        ) : (
          <>Page {page} of {pages}</>
        )}
      </p>
      <div className="flex items-center gap-1.5">
        {page > 1 ? (
          <Link href={href(page - 1)} aria-label="Previous page" className={cx(base, "text-ink-2 hover:bg-cream")}>
            <ChevronLeft size={16} />
          </Link>
        ) : (
          <span className={cx(base, "text-faint/60")} aria-hidden="true"><ChevronLeft size={16} /></span>
        )}
        {items.map((n, i) =>
          n === "gap" ? (
            <span key={`g${i}`} className="px-1 text-faint">…</span>
          ) : n === page ? (
            <span key={n} aria-current="page" className={cx(base, "bg-[image:var(--grad-navy)] text-white shadow-[0_8px_16px_-10px_rgb(27_35_64_/_0.9)]")}>{n}</span>
          ) : (
            <Link key={n} href={href(n)} className={cx(base, "text-ink-2 hover:bg-cream")}>{n}</Link>
          ),
        )}
        {page < pages ? (
          <Link href={href(page + 1)} aria-label="Next page" className={cx(base, "text-ink-2 hover:bg-cream")}>
            <ChevronRight size={16} />
          </Link>
        ) : (
          <span className={cx(base, "text-faint/60")} aria-hidden="true"><ChevronRight size={16} /></span>
        )}
      </div>
    </nav>
  );
}

export const sp = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
