import { Suspense } from "react";
import Link from "next/link";
import { count, eq } from "drizzle-orm";
import { ExternalLink, LogOut } from "lucide-react";
import { requireAdmin } from "@/lib/session";
import { getDb, schema } from "@/lib/db";
import { LogoMark } from "@/components/logo";
import { AdminNav } from "@/components/admin/admin-nav";
import { logout } from "../actions";

export default function DashLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[250px_1fr]">
      <aside className="bg-navy px-4 py-4 text-white lg:sticky lg:top-0 lg:h-dvh lg:py-6">
        <Link href="/admin/" className="mb-4 flex items-center gap-2.5 px-2 lg:mb-8">
          <LogoMark light className="h-8 w-8" />
          <span className="font-bold">DonatewithCrypto</span>
          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider text-white/70">Admin</span>
        </Link>
        <Suspense fallback={<AdminNav />}>
          <NavWithBadges />
        </Suspense>
        <div className="mt-6 hidden border-t border-white/10 pt-4 lg:block">
          <Link href="/" target="_blank" className="flex items-center gap-2 px-3 py-2 text-sm text-white/60 hover:text-white">
            <ExternalLink size={16} /> View website
          </Link>
        </div>
      </aside>
      <div className="min-w-0">
        <Suspense fallback={<div className="p-8 text-muted">Loading…</div>}>
          <Authed>{children}</Authed>
        </Suspense>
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
  return (
    <>
      <header className="flex items-center justify-end gap-4 border-b border-line bg-white px-6 py-3">
        <span className="text-sm text-muted">
          Signed in as <strong className="text-ink">{user.name}</strong>
        </span>
        <form action={logout}>
          <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-ink-2 hover:bg-cream">
            <LogOut size={15} /> Sign out
          </button>
        </form>
      </header>
      <main className="px-4 py-6 sm:px-8 sm:py-8">{children}</main>
    </>
  );
}
