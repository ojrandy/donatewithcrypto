import { verifyOrderAccess } from "../../../../../core/orders.ts";
import { readProof } from "../../../../../core/proofs.ts";
import { currentAdmin } from "../../../../../server/admin-auth.ts";
import { getCtx } from "../../../../../server/ctx.ts";

/** Serves one payment proof, only to the admin or to the holder of this order's link. Never cached, never sniffed. */
export async function GET(req: Request, { params }: RouteContext<"/order/[id]/proof/[proofId]">) {
  const { id, proofId } = await params;
  const ctx = getCtx();
  const token = new URL(req.url).searchParams.get("t");
  const allowed = verifyOrderAccess(ctx, id, token) || (await currentAdmin()) !== null;
  const proof = allowed ? readProof(ctx, proofId) : null;
  if (!proof || proof.orderId !== id) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(proof.bytes), {
    headers: {
      "Content-Type": proof.mime,
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox",
    },
  });
}
