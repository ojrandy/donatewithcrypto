import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { PageTitle, Panel } from "@/components/admin/ui";
import { AdminForm, SubmitButton } from "@/components/admin/admin-form";
import { addAdmin, changePassword, saveStats } from "../../actions";
import { dateTime } from "@/lib/format";

export default async function SettingsPage() {
  const me = await requireAdmin();
  const db = await getDb();
  const [[row], admins] = await Promise.all([
    db.select().from(schema.settings).where(eq(schema.settings.key, "site_stats")),
    db.select({ name: schema.adminUsers.name, email: schema.adminUsers.email, createdAt: schema.adminUsers.createdAt }).from(schema.adminUsers).orderBy(asc(schema.adminUsers.createdAt)),
  ]);
  const s = (row?.value ?? {}) as Record<string, number>;
  const mailReady = !!process.env.SMTP_HOST;

  return (
    <>
      <PageTitle title="Settings" />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Headline statistics">
          <p className="mb-4 text-sm text-muted">
            Shown on the homepage, About, Impact and country pages. Counts of causes, countries and coins are calculated
            automatically. Confirming donations increases these totals.
          </p>
          <AdminForm action={saveStats} className="grid gap-4 sm:grid-cols-2">
            {[
              ["totalDonated", "Total donated since launch ($)", s.totalDonated],
              ["donors", "Donors", s.donors],
              ["grants", "Grants made", s.grants],
              ["sinceYear", "Crypto giving since (year)", s.sinceYear ?? 2021],
              ["foundedYear", "Organization founded (year)", s.foundedYear ?? 1999],
            ].map(([n, l, v]) => (
              <div key={String(n)}>
                <label className="label" htmlFor={String(n)}>
                  {l}
                </label>
                <input id={String(n)} name={String(n)} type="number" min={0} defaultValue={Number(v ?? 0)} className="field" />
              </div>
            ))}
            <div className="sm:col-span-2">
              <SubmitButton variant="primary">Save statistics</SubmitButton>
            </div>
          </AdminForm>
        </Panel>

        <div className="space-y-6">
          <Panel title="Email delivery">
            <p className="text-sm">
              Status:{" "}
              {mailReady ? (
                <strong className="text-success">SMTP configured ({process.env.SMTP_HOST})</strong>
              ) : (
                <strong className="text-warn">Not configured — emails are only logged on the server</strong>
              )}
            </p>
            <p className="mt-2 text-sm text-muted">
              Notifications go to <strong>{process.env.NOTIFY_EMAIL ?? "info@donatewithcrypto.co"}</strong>. Configure with the
              SMTP_* environment variables (see README).
            </p>
          </Panel>

          <Panel title="Change your password">
            <AdminForm action={changePassword} className="space-y-3" resetOnSuccess>
              <input name="current" type="password" required placeholder="Current password" autoComplete="current-password" className="field" />
              <input name="next" type="password" required minLength={12} placeholder="New password (12+ characters)" autoComplete="new-password" className="field" />
              <input name="confirm" type="password" required placeholder="Repeat new password" autoComplete="new-password" className="field" />
              <SubmitButton>Update password</SubmitButton>
            </AdminForm>
          </Panel>

          <Panel title="Dashboard users">
            <ul className="mb-5 divide-y divide-line text-sm">
              {admins.map((a) => (
                <li key={a.email} className="flex justify-between gap-3 py-2">
                  <span>
                    <strong className="text-ink">{a.name}</strong> <span className="text-muted">{a.email}</span>
                    {a.email === me.email && <span className="ml-1 text-xs text-amber-deep">(you)</span>}
                  </span>
                  <span className="shrink-0 text-muted">{dateTime(a.createdAt)}</span>
                </li>
              ))}
            </ul>
            <AdminForm action={addAdmin} className="grid gap-3 sm:grid-cols-2" resetOnSuccess>
              <input name="name" required placeholder="Name" className="field" />
              <input name="email" type="email" required placeholder="Email" className="field" />
              <input name="password" type="password" required minLength={12} placeholder="Temporary password" autoComplete="new-password" className="field" />
              <input name="current" type="password" required placeholder="Your password" autoComplete="current-password" className="field" />
              <div className="sm:col-span-2">
                <SubmitButton variant="ghost">Add user</SubmitButton>
              </div>
            </AdminForm>
          </Panel>
        </div>
      </div>
    </>
  );
}
