"use server";

import { redirect } from "next/navigation";
import { OrderError } from "../core/context.ts";
import { placeOrder } from "../core/checkout.ts";
import { submitProof } from "../core/proofs.ts";
import { verifyOrderAccess } from "../core/orders.ts";
import { getCtx } from "../server/ctx.ts";
import { rateLimit } from "../server/rate-limit.ts";
import { run, str, type ActionState } from "../server/run.ts";

const MIN = 60_000;

/** Checkout. The browser sends ids, quantities, contact and address; every number is computed in the core. */
export async function placeOrderAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const failed = await run(async () => {
    await rateLimit("place-order", 10, 10 * MIN);
    const items = [...fd.keys()]
      .filter((k) => k.startsWith("qty_"))
      .map((k) => ({ productId: k.slice(4), qty: Number(fd.get(k)) }))
      .filter((i) => Number.isInteger(i.qty) && i.qty > 0);
    if (items.length === 0) throw new OrderError("empty_cart", "Choose at least one product.");
    const placed = placeOrder(getCtx(), {
      warehouseId: str(fd, "warehouse"),
      items,
      email: str(fd, "email"),
      shipping: {
        name: str(fd, "name"),
        line1: str(fd, "line1"),
        line2: str(fd, "line2"),
        city: str(fd, "city"),
        region: str(fd, "region"),
        postal: str(fd, "postal"),
        country: str(fd, "country"),
      },
      paymentMethodId: str(fd, "paymentMethod"),
    });
    const u = new URL(placed.link);
    redirect(u.pathname + u.search); // throws; handled by Next, not by run()
  });
  return failed;
}

/** Customer uploads proof of payment. The order link token is checked again here, not just on the page. */
export async function uploadProofAction(orderId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    await rateLimit("upload-proof", 8, 10 * MIN);
    const ctx = getCtx();
    if (!verifyOrderAccess(ctx, orderId, str(fd, "t"))) throw new OrderError("forbidden", "This link isn't valid for this order.");
    const file = fd.get("proof");
    if (!(file instanceof File) || file.size === 0) throw new OrderError("bad_file", "Choose a file to upload.");
    submitProof(ctx, { orderId, bytes: new Uint8Array(await file.arrayBuffer()), note: str(fd, "note") });
    return "Thanks. We'll review your payment and email you.";
  });
}
