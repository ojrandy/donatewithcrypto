import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getAdmin } from "@/lib/session";

/**
 * Serves one donor screenshot, to a signed-in admin only (D-27). Not signed in, or no such file, is the same 404.
 * Never cached, never type-sniffed, and sandboxed so an image that is really something else can't run.
 */
export async function GET(_req: Request, { params }: RouteContext<"/admin/donations/[id]/proof/[proofId]">) {
  const { id, proofId } = await params;
  const uuid = /^[0-9a-f-]{36}$/i;
  if (!uuid.test(id) || !uuid.test(proofId) || !(await getAdmin())) return new Response("Not found", { status: 404 });
  const db = await getDb();
  const [p] = await db
    .select({ mime: schema.donationProofs.mime, data: schema.donationProofs.data })
    .from(schema.donationProofs)
    .where(and(eq(schema.donationProofs.id, proofId), eq(schema.donationProofs.donationId, id)));
  if (!p) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(p.data), {
    headers: {
      "Content-Type": p.mime,
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'; img-src 'self' data:; sandbox",
    },
  });
}
