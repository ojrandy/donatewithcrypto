import Link from "next/link";
import { cx } from "@/lib/format";

export function PageTitle({ title, sub, actions }: { title: string; sub?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-ink">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, children, className, actions }: { title?: string; children: React.ReactNode; className?: string; actions?: React.ReactNode }) {
  return (
    <section className={cx("rounded-2xl border border-line bg-white", className)}>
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
  new: "bg-[#E8EEFB] text-[#2647A8]",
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
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="border-b border-line bg-paper text-xs uppercase tracking-wider text-muted">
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

export function Pager({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) {
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between text-sm">
      <span className="text-muted">
        Page {page} of {pages}
      </span>
      <div className="flex gap-2">
        {page > 1 && (
          <Link href={href(page - 1)} className="btn btn-ghost px-3 py-2 text-sm">
            ← Previous
          </Link>
        )}
        {page < pages && (
          <Link href={href(page + 1)} className="btn btn-ghost px-3 py-2 text-sm">
            Next →
          </Link>
        )}
      </div>
    </div>
  );
}

export const sp = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
