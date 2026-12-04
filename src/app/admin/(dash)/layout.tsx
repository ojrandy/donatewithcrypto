import { Suspense } from "react";
import Link from "next/link";
import { count, eq } from "drizzle-orm";
import { ExternalLink, LogOut, Search, ShieldCheck } from "@/components/admin/icons";
import { requireAdmin } from "@/lib/session";
import { getDb, schema } from "@/lib/db";
import { LogoMark } from "@/components/logo";
import { AdminNav } from "@/components/admin/admin-nav";
import { logout } from "../actions";

export default function DashLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="mx-auto w-full max-w-[1500px] p-0 lg:p-6">
      <div className="adm-shell !rounded-none lg:flex lg:min-h-[calc(100dvh-3rem)] lg:!rounded-[30px]">
        <aside className="bg-[image:var(--grad-navy)] text-white lg:w-[88px] lg:shrink-0 lg:rounded-l-[30px]">
          <div className="flex items-center gap-3 px-4 py-1 lg:sticky lg:top-6 lg:h-[calc(100dvh-3rem)] lg:flex-col lg:gap-0 lg:px-0 lg:py-6">
            <Link href="/admin/" aria-label="Dashboard home" className="shrink-0 lg:mb-8">
              <LogoMark light className="h-9 w-9" />
            </Link>
            <div className="min-w-0 flex-1 lg:flex-none">
              <Suspense fallback={<AdminNav />}>
                <NavWithBadges />
              </Suspense>
            </div>
            <div className="hidden lg:mt-auto lg:block">
              <Link href="/" target="_blank" aria-label="View website" title="View website" className="grid h-11 w-11 place-items-center rounded-xl text-white/55 hover:bg-white/10 hover:text-white">
                <ExternalLink size={19} />
              </Link>
            </div>
          </div>
        </aside>
        <div className="min-w-0 flex-1">
          <Suspense fallback={<div className="p-8 text-muted">Loading…</div>}>
            <Authed>{children}</Authed>
          </Suspense>
        </div>
      </div>
    </div>
  );
}

async function NavWithBadges() {
  await requireAdmin();
  const db = await getDb();
  const [[d], [m], [a]] = await Promise.all([
    db.select({ n: count() }).from(schema.donations).where(eq(schema.donations.status, "pending")),
    db.select({ n: count() }).from(schema.messages).where(eq(schema.messages.status, "new")),
    db.select({ n: count() }).from(schema.applications).where(eq(schema.applications.status, "new")),
  ]);
  return <AdminNav badges={{ "/admin/donations/": d.n, "/admin/messages/": m.n, "/admin/applications/": a.n }} />;
}

async function Authed({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  const initials = user.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <>
      <header className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 sm:px-8 sm:py-3.5">
        <form action="/admin/donations/" method="get" className="relative order-last w-full sm:order-none sm:w-auto sm:min-w-[220px] sm:flex-1 sm:max-w-md">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
          <input name="q" placeholder="Search donations, reference, TXID or email…" className="w-full rounded-xl border border-transparent bg-paper py-2.5 pl-10 pr-3 text-sm placeholder:text-faint focus:border-amber focus:bg-white focus:outline-none" />
        </form>
        <div className="ml-auto flex items-center gap-2 sm:ml-auto">
          <Link href="/admin/donations/?status=pending" className="inline-flex items-center gap-1.5 rounded-xl bg-[image:var(--grad-navy)] px-3.5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_20px_-12px_rgb(27_35_64_/_0.8)] hover:brightness-125">
            <ShieldCheck size={16} /> <span className="hidden sm:inline">Verify donations</span><span className="sm:hidden">Verify</span>
          </Link>
          <span className="ml-1 hidden items-center gap-2.5 sm:flex">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[image:var(--grad-amber)] text-xs font-bold text-navy">{initials}</span>
            <span className="text-sm font-semibold text-ink">{user.name}</span>
          </span>
          <form action={logout}>
            <button type="submit" aria-label="Sign out" title="Sign out" className="grid h-9 w-9 place-items-center rounded-xl text-muted hover:bg-cream hover:text-ink">
              <LogOut size={17} />
            </button>
          </form>
        </div>
      </header>
      <main className="px-4 py-6 sm:px-8 sm:py-8">{children}</main>
    </>
  );
}
