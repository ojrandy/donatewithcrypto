import nodemailer, { type Transporter } from "nodemailer";
import { markMailFailed, markMailSent, pendingMail } from "../core/outbox.ts";
import { runOrderJobs } from "../core/jobs.ts";
import { getCtx } from "./ctx.ts";

const g = globalThis as unknown as { __storeTransport?: Transporter; __storeTimers?: boolean };

function transport() {
  g.__storeTransport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST ?? "localhost",
    port: Number(process.env.SMTP_PORT ?? 1026),
    secure: process.env.SMTP_SECURE === "1",
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" } : undefined,
  });
  return g.__storeTransport;
}

/** Sends what the outbox holds. A failure is recorded on the row and retried on the next run (up to 8 attempts). */
export async function drainOutbox(): Promise<{ sent: number; failed: number }> {
  const ctx = getCtx();
  let sent = 0;
  let failed = 0;
  for (const m of pendingMail(ctx.db)) {
    try {
      await transport().sendMail({ from: process.env.MAIL_FROM ?? ctx.config.storeInbox, to: m.to_addr, subject: m.subject, text: m.body });
      markMailSent(ctx.db, m.id, ctx.now());
      sent++;
    } catch (err) {
      markMailFailed(ctx.db, m.id, err instanceof Error ? err.message : String(err));
      failed++;
    }
  }
  return { sent, failed };
}

/** Called once from instrumentation.ts: mail every 15 s, reminders and auto-cancel every 15 min. */
export function startBackgroundWork(): void {
  if (g.__storeTimers) return;
  g.__storeTimers = true;
  const guard = (name: string, fn: () => unknown) => () => {
    Promise.resolve()
      .then(fn)
      .catch((err) => console.error(`[store] ${name} failed`, err));
  };
  setInterval(guard("mail", drainOutbox), 15_000).unref();
  setInterval(guard("jobs", () => runOrderJobs(getCtx())), 15 * 60_000).unref();
  guard("jobs", () => runOrderJobs(getCtx()))();
}
