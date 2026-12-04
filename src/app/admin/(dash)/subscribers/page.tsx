import { desc } from "drizzle-orm";
import { Download } from "@/components/admin/icons";
import { getDb, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { PageTitle, Table } from "@/components/admin/ui";
import { dateTime } from "@/lib/format";

export default async function SubscribersPage() {
  await requireAdmin();
  const db = await getDb();
  const rows = await db.select().from(schema.subscribers).orderBy(desc(schema.subscribers.createdAt)).limit(500);
  return (
    <>
      <PageTitle
        title="Newsletter subscribers"
        sub={`${rows.length} shown. Export to import into your email tool.`}
        actions={
          <>
            <a href="/admin/export/subscribers/" download className="btn btn-ghost px-4 py-2.5 text-sm">
            <Download size={16} /> Export CSV
          </a>
          </>
        }
      />
      <Table head={["Email", "Subscribed"]} empty={!rows.length}>
        {rows.map((s) => (
          <tr key={s.email}>
            <td className="px-4 py-3">{s.email}</td>
            <td className="px-4 py-3 text-muted">{dateTime(s.createdAt)}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
