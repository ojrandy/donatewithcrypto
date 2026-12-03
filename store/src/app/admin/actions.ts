"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createProduct, setStockCounting, updateProduct, type WarehouseCell } from "../../core/catalog.ts";
import { OrderError } from "../../core/context.ts";
import { acceptPayment, cancelOrder, markDelivered, markShipped, rejectPayment, startProcessing } from "../../core/orders.ts";
import { methodPatch, setCoinPrice, updatePaymentMethod } from "../../core/payment-methods.ts";
import { checkPassword, endAdminSession, requireAdmin, startAdminSession } from "../../server/admin-auth.ts";
import { getCtx } from "../../server/ctx.ts";
import { clientIp, rateLimit } from "../../server/rate-limit.ts";
import { run, str, type ActionState } from "../../server/run.ts";

const MIN = 60_000;

export async function loginAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    await rateLimit("admin-login", 8, 15 * MIN);
    const id = str(fd, "id").trim();
    if (!checkPassword(id, str(fd, "password"))) throw new OrderError("bad_login", "Wrong ID or password.");
    await startAdminSession();
    redirect("/admin/");
  });
}

export async function logoutAction(): Promise<void> {
  await endAdminSession();
  redirect("/admin/login/");
}

/** Every order action: sign-in check first, then the rate limit, then the core (which enforces the state machine). */
async function guarded(fn: (adminId: string) => void | string): Promise<ActionState> {
  const adminId = await requireAdmin();
  return run(async () => {
    await rateLimit("admin-action", 120, 10 * MIN);
    return fn(adminId);
  });
}

export async function acceptAction(orderId: string): Promise<ActionState> {
  return guarded((a) => {
    const { backorder } = acceptPayment(getCtx(), orderId, a);
    return backorder ? "Marked paid. Stock ran out: this is a backorder." : "Marked paid.";
  });
}
export async function rejectAction(orderId: string, _p: ActionState, fd: FormData): Promise<ActionState> {
  return guarded((a) => {
    rejectPayment(getCtx(), orderId, a, str(fd, "reason"));
    return "Proof rejected; the customer was emailed.";
  });
}
export async function processAction(orderId: string): Promise<ActionState> {
  return guarded((a) => {
    startProcessing(getCtx(), orderId, a);
  });
}
export async function shipAction(orderId: string, _p: ActionState, fd: FormData): Promise<ActionState> {
  return guarded((a) => {
    markShipped(getCtx(), orderId, a, { carrier: str(fd, "carrier"), trackingNumber: str(fd, "tracking"), trackingUrl: str(fd, "url") });
  });
}
export async function deliverAction(orderId: string): Promise<ActionState> {
  return guarded((a) => {
    markDelivered(getCtx(), orderId, a);
  });
}
export async function cancelAction(orderId: string, _p: ActionState, fd: FormData): Promise<ActionState> {
  return guarded((a) => {
    cancelOrder(getCtx(), orderId, { kind: "admin", id: a }, { reason: str(fd, "reason"), refundNote: str(fd, "refund") });
    return "Order cancelled.";
  });
}

/** Payment-detail edit. Needs the admin's password again (checked here, on the server, in the same action). */
export async function updateMethodAction(methodId: string, _p: ActionState, fd: FormData): Promise<ActionState> {
  const adminId = await requireAdmin();
  return run(async () => {
    await rateLimit("payment-edit", 10, 15 * MIN);
    const details: Record<string, string> = {};
    for (let i = 0; i < 10; i++) {
      const k = str(fd, `dk${i}`).trim();
      const v = str(fd, `dv${i}`).trim();
      if (k && v) details[k] = v;
    }
    const type = (getCtx().db.prepare("SELECT type FROM payment_methods WHERE id = ?").get(methodId) as { type: string } | undefined)?.type;
    const patch = methodPatch.parse({
      label: str(fd, "label"),
      instructions: str(fd, "instructions"),
      enabled: fd.get("enabled") === "on",
      details,
      ...(type === "crypto" && { coin: str(fd, "coin"), coinDecimals: Number(str(fd, "decimals")) }),
    });
    updatePaymentMethod(getCtx(), { verifyPassword: checkPassword }, { methodId, adminId, password: str(fd, "password"), patch, ip: await clientIp() });
    return "Saved. The store inbox was emailed.";
  });
}

export async function setPriceAction(methodId: string, _p: ActionState, fd: FormData): Promise<ActionState> {
  const adminId = await requireAdmin();
  return run(async () => {
    await rateLimit("coin-price", 30, 15 * MIN);
    const dollars = z.coerce.number().positive().max(100_000_000).parse(str(fd, "price"));
    setCoinPrice(getCtx(), { methodId, adminId, priceCents: Math.round(dollars * 100), ip: await clientIp() });
    return "Price updated for new orders.";
  });
}

/* --------------------------------------------------------------------------- catalogue */

/** Reads one price/stock cell per warehouse from the form. Blank price = not sold there; blank stock = leave as is. */
function cellsFromForm(fd: FormData): (WarehouseCell & { expectedOnHand: number | null })[] {
  const warehouses = getCtx().db.prepare("SELECT id FROM warehouses ORDER BY id").all() as { id: string }[];
  const whole = (v: string) => (v.trim() === "" ? null : Number(v));
  return warehouses.map((w) => {
    const dollars = str(fd, `price_${w.id}`).trim();
    return {
      warehouseId: w.id,
      priceCents: dollars === "" ? null : Math.round(Number(dollars) * 100),
      onHand: whole(str(fd, `stock_${w.id}`)),
      lowStockAt: whole(str(fd, `low_${w.id}`)),
      expectedOnHand: whole(str(fd, `expected_${w.id}`)),
    };
  });
}

export async function createProductAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const adminId = await requireAdmin();
  return run(async () => {
    await rateLimit("catalog-edit", 60, 10 * MIN);
    const p = createProduct(getCtx(), adminId, {
      sku: str(fd, "sku"),
      name: str(fd, "name"),
      weightG: Number(str(fd, "weight")),
      active: fd.get("active") === "on",
      cells: cellsFromForm(fd),
    });
    return `Added ${p.name}.`;
  });
}

export async function updateProductAction(productId: string, _p: ActionState, fd: FormData): Promise<ActionState> {
  const adminId = await requireAdmin();
  return run(async () => {
    await rateLimit("catalog-edit", 60, 10 * MIN);
    updateProduct(getCtx(), adminId, productId, {
      name: str(fd, "name"),
      weightG: Number(str(fd, "weight")),
      active: fd.get("active") === "on",
      cells: cellsFromForm(fd),
    });
    return "Saved.";
  });
}

export async function stockCountingAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const adminId = await requireAdmin();
  return run(async () => {
    await rateLimit("catalog-edit", 60, 10 * MIN);
    setStockCounting(getCtx(), adminId, fd.get("on") === "on");
    return "Saved.";
  });
}
