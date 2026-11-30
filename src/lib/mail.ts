import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { site } from "./site";

/**
 * Outgoing mail goes through the organization's own webmail SMTP — no third-party API.
 * Configure SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS / MAIL_FROM / NOTIFY_EMAIL.
 * Without SMTP_HOST (local dev) messages are printed to the server console instead.
 */
let transporter: Transporter | null = null;
function getTransport() {
  if (!process.env.SMTP_HOST) return null;
  transporter ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 465),
    secure: Number(process.env.SMTP_PORT ?? 465) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  return transporter;
}

export const notifyAddress = () => process.env.NOTIFY_EMAIL ?? site.email;
const fromAddress = () => process.env.MAIL_FROM ?? `${site.name} <${site.email}>`;

type Mail = { to: string; subject: string; text: string; html?: string; replyTo?: string };

/** Never throws: a mail failure must not lose a donation or form submission. */
export async function sendMail(mail: Mail): Promise<boolean> {
  const t = getTransport();
  if (!t) {
    console.info(`\n[mail:dev] To: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n`);
    return true;
  }
  try {
    await t.sendMail({ from: fromAddress(), ...mail });
    return true;
  } catch (err) {
    console.error("[mail] send failed:", (err as Error).message);
    return false;
  }
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Minimal branded HTML wrapper for transactional emails. */
export function emailHtml(title: string, rows: [string, string][], intro?: string, outro?: string) {
  const body = rows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 12px 6px 0;color:#5B6382;white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="padding:6px 0;color:#0E1A3A">${esc(v)}</td></tr>`,
    )
    .join("");
  return `<!doctype html><html><body style="margin:0;background:#F7F3EC;font-family:Inter,Segoe UI,Arial,sans-serif">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
<div style="font-weight:700;font-size:18px;color:#0E1A3A;margin-bottom:20px">${site.name}</div>
<div style="background:#fff;border-radius:14px;padding:28px;border:1px solid #E7E0D2">
<h1 style="font-size:20px;margin:0 0 12px;color:#0E1A3A">${esc(title)}</h1>
${intro ? `<p style="color:#2B3456;line-height:1.6;margin:0 0 16px">${esc(intro)}</p>` : ""}
<table style="border-collapse:collapse;font-size:14px;width:100%">${body}</table>
${outro ? `<p style="color:#2B3456;line-height:1.6;margin:16px 0 0">${esc(outro)}</p>` : ""}
</div>
<p style="color:#5B6382;font-size:12px;line-height:1.6;margin-top:20px">${site.name} is a program of ${site.org.legalName}, a US ${site.org.status} (EIN ${site.org.ein}). ${site.org.street}, ${site.org.city}, ${site.org.region} ${site.org.postalCode}.</p>
</div></body></html>`;
}
