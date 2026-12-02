import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { tx } from "./db.ts";
import { type Ctx, OrderError } from "./context.ts";
import { queueMail } from "./outbox.ts";
import { getOrder, move, stockCountingOn } from "./orders.ts";

export const MAX_PROOF_BYTES = 5 * 1024 * 1024;

/** Identifies a file by its first bytes; the name and the browser's claimed type are ignored. */
export function sniffProof(b: Uint8Array): { mime: string; ext: string } | null {
  const at = (i: number, ...bytes: number[]) => bytes.every((x, k) => b[i + k] === x);
  if (at(0, 0xff, 0xd8, 0xff)) return { mime: "image/jpeg", ext: "jpg" };
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { mime: "image/png", ext: "png" };
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return { mime: "image/webp", ext: "webp" };
  if (at(0, 0x25, 0x50, 0x44, 0x46, 0x2d)) return { mime: "application/pdf", ext: "pdf" };
  return null;
}

/**
 * Customer uploads proof of payment: PENDING_PAYMENT -> PAYMENT_SUBMITTED.
 * The caller has already checked the order link token. The file goes to the private directory.
 */
export function submitProof(ctx: Ctx, args: { orderId: string; bytes: Uint8Array; note?: string | null }): { proofId: string } {
  const { bytes } = args;
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_PROOF_BYTES) throw new OrderError("bad_file", "The file must be under 5 MB.");
  const kind = sniffProof(bytes);
  if (!kind) throw new OrderError("bad_file", "Upload a JPEG, PNG, WebP or PDF.");

  const pre = getOrder(ctx, args.orderId);
  if (!pre) throw new OrderError("not_found", "Order not found.");
  if (pre.status !== "PENDING_PAYMENT") throw new OrderError("bad_transition", "This order isn't waiting for a payment proof.");
  if (ctx.now() >= pre.pay_deadline_at) throw new OrderError("expired", "The payment window for this order has closed.");

  const proofId = randomUUID();
  const rel = join("proofs", pre.id, `${proofId}.${kind.ext}`);
  const abs = join(ctx.config.privateDir, rel);
  mkdirSync(join(ctx.config.privateDir, "proofs", pre.id), { recursive: true });
  writeFileSync(abs, bytes, { flag: "wx" });
  const sha = createHash("sha256").update(bytes).digest("hex");
  const note = args.note?.trim().slice(0, 500) || null;

  try {
    tx(ctx.db, () => {
      const o = getOrder(ctx, pre.id);
      if (!o) throw new OrderError("not_found", "Order not found.");
      if (ctx.now() >= o.pay_deadline_at) throw new OrderError("expired", "The payment window for this order has closed.");

      let short = false;
      if (stockCountingOn(ctx)) {
        const r = ctx.db
          .prepare(
            `SELECT COUNT(*) AS n FROM order_items i
               LEFT JOIN stock_levels s ON s.product_id = i.product_id AND s.warehouse_id = ?
              WHERE i.order_id = ? AND (s.on_hand IS NULL OR s.on_hand < i.qty)`,
          )
          .get(o.warehouse_id, o.id) as { n: number };
        short = r.n > 0;
      }
      const reused = ctx.db.prepare("SELECT o.number FROM payment_proofs p JOIN orders o ON o.id = p.order_id WHERE p.sha256 = ? AND p.order_id <> ? LIMIT 1").get(sha, o.id) as
        | { number: string }
        | undefined;

      ctx.db
        .prepare("INSERT INTO payment_proofs (id, order_id, path, mime, size, sha256, note, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)")
        .run(proofId, o.id, rel, kind.mime, bytes.byteLength, sha, note, ctx.now());
      move(ctx, o, "PAYMENT_SUBMITTED", { kind: "customer" }, null, { stock_short: short ? 1 : 0 });

      const warnings = [
        short ? "WARNING: stock is currently short for at least one line." : "",
        reused ? `WARNING: the same file was already uploaded for order ${reused.number}.` : "",
      ].filter(Boolean);
      queueMail(
        ctx.db,
        ctx.now(),
        ctx.config.storeInbox,
        `Payment proof to review: ${o.number}`,
        [`Order ${o.number} has a new payment proof waiting for review.`, ...warnings].join("\n"),
      );
    });
  } catch (err) {
    rmSync(abs, { force: true });
    throw err;
  }
  return { proofId };
}

/** Reads a proof for an authorised route handler (admin session or the order's own token). */
export function readProof(ctx: Ctx, proofId: string): { orderId: string; mime: string; bytes: Buffer } | null {
  const p = ctx.db.prepare("SELECT order_id, path, mime FROM payment_proofs WHERE id = ?").get(proofId) as
    | { order_id: string; path: string; mime: string }
    | undefined;
  if (!p) return null;
  const root = resolve(ctx.config.privateDir);
  const abs = resolve(root, p.path);
  if (!abs.startsWith(root + sep)) return null;
  return { orderId: p.order_id, mime: p.mime, bytes: readFileSync(abs) };
}
