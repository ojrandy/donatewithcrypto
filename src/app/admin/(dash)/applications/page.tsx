import { Download } from "@/components/admin/icons";
import { count, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { PageTitle, StatusPill, Tabs, sp } from "@/components/admin/ui";
import { AdminForm, SubmitButton } from "@/components/admin/admin-form";
import { setApplicationStatus } from "../../actions";
import { dateTime } from "@/lib/format";

const STATUSES = ["new", "reviewing", "approved", "declined"] as const;

export default async function ApplicationsPage({ searchParams }: PageProps<"/admin/applications">) {
  await requireAdmin();
  const status = sp((await searchParams).status) || "new";
  const A = schema.applications;
  const db = await getDb();
  const [rows, counts] = await Promise.all([
    db.select().from(A).where(status === "all" ? undefined : eq(A.status, status)).orderBy(desc(A.createdAt)).limit(100),
    db.select({ status: A.status, n: count() }).from(A).groupBy(A.status),
  ]);
  const c = Object.fromEntries(counts.map((r) => [r.status, r.n]));

  return (
    <>
      <PageTitle title="Nonprofit applications" sub="Applications from the For Nonprofits page. Each one was also emailed to the inbox."
        actions={
          <a href="/admin/export/applications/" download className="btn btn-ghost px-4 py-2.5 text-sm">
            <Download size={16} /> Export CSV
          </a>
        }
      />
      <Tabs
        active={status}
        items={[...STATUSES.map((s) => ({ key: s, label: s[0].toUpperCase() + s.slice(1), count: c[s] ?? 0, href: `/admin/applications/?status=${s}` })), { key: "all", label: "All", href: "/admin/applications/?status=all" }]}
      />
      {!rows.length && <p className="rounded-2xl border border-line bg-white p-8 text-center text-muted">No applications here.</p>}
      <div className="space-y-4">
        {rows.map((a) => (
          <article key={a.id} className="rounded-2xl border border-line bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-ink">{a.orgName}</h2>
                <p className="text-sm text-muted">
                  {a.country}
                  {a.category && ` · ${a.category}`}
                  {a.registration && ` · Reg: ${a.registration}`} · {dateTime(a.createdAt)}
                </p>
              </div>
              <StatusPill status={a.status} />
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink-2">{a.description}</p>
            <p className="mt-3 text-sm">
              <a href={`mailto:${a.email}?subject=${encodeURIComponent(`Your DonatewithCrypto application — ${a.orgName}`)}`} className="link">
                {a.contactName} &lt;{a.email}&gt;
              </a>
              {a.website && (
                <>
                  {" · "}
                  <a href={/^https?:\/\//.test(a.website) ? a.website : `https://${a.website}`} target="_blank" rel="noopener noreferrer nofollow" className="link">
                    {a.website}
                  </a>
                </>
              )}
            </p>
            <AdminForm action={setApplicationStatus} className="mt-4 grid gap-2 border-t border-line pt-4 sm:grid-cols-[1fr_180px_auto]">
              <input type="hidden" name="id" value={a.id} />
              <input name="adminNote" defaultValue={a.adminNote ?? ""} placeholder="Internal note" className="field py-2 text-sm" />
              <select name="status" defaultValue={a.status} className="field py-2 text-sm">
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <SubmitButton>Update</SubmitButton>
            </AdminForm>
          </article>
        ))}
      </div>
    </>
  );
}
