import { Download } from "@/components/admin/icons";
import { count, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { PageTitle, StatusPill, Tabs, sp } from "@/components/admin/ui";
import { setMessageStatus } from "../../actions";
import { dateTime } from "@/lib/format";

export default async function MessagesPage({ searchParams }: PageProps<"/admin/messages">) {
  await requireAdmin();
  const status = sp((await searchParams).status) || "new";
  const M = schema.messages;
  const db = await getDb();
  const [rows, counts] = await Promise.all([
    db.select().from(M).where(status === "all" ? undefined : eq(M.status, status)).orderBy(desc(M.createdAt)).limit(100),
    db.select({ status: M.status, n: count() }).from(M).groupBy(M.status),
  ]);
  const c = Object.fromEntries(counts.map((r) => [r.status, r.n]));

  return (
    <>
      <PageTitle title="Messages" sub="Contact-form messages. Each one was also delivered to the webmail inbox — reply from there."
        actions={
          <a href="/admin/export/messages/" download className="btn btn-ghost px-4 py-2.5 text-sm">
            <Download size={16} /> Export CSV
          </a>
        }
      />
      <Tabs
        active={status}
        items={[
          { key: "new", label: "New", count: c.new ?? 0, href: "/admin/messages/?status=new" },
          { key: "replied", label: "Replied", count: c.replied ?? 0, href: "/admin/messages/?status=replied" },
          { key: "archived", label: "Archived", count: c.archived ?? 0, href: "/admin/messages/?status=archived" },
          { key: "all", label: "All", href: "/admin/messages/?status=all" },
        ]}
      />
      {!rows.length && <p className="rounded-2xl border border-line bg-white p-8 text-center text-muted">No messages here.</p>}
      <div className="space-y-4">
        {rows.map((m) => (
          <article key={m.id} className="rounded-2xl border border-line bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-bold text-ink">{m.topic}</p>
                <p className="text-sm text-muted">
                  {m.name} &lt;{m.email}&gt; · {dateTime(m.createdAt)}
                </p>
              </div>
              <StatusPill status={m.status} />
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink-2">{m.message}</p>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
              <a
                href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.topic}`)}`}
                className="btn btn-dark px-4 py-2 text-sm"
              >
                Reply by email
              </a>
              {(["replied", "archived", "new"] as const)
                .filter((s) => s !== m.status)
                .map((s) => (
                  <form key={s} action={setMessageStatus}>
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="status" value={s} />
                    <button className="btn btn-ghost px-4 py-2 text-sm capitalize">Mark {s}</button>
                  </form>
                ))}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
