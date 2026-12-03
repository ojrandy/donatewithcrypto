"use server";

import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { and, count, eq, isNull, ne } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { emailHtml, notifyAddress, sendMail } from "@/lib/mail";
import { rateLimit } from "@/lib/rate-limit";
import { MAX_PROOFS_PER_DONATION, MAX_PROOF_BYTES, sniffImage } from "@/lib/proofs";
import { normalizeTxid, txidProblem, explorerUrl } from "@/lib/txid";
import { money2 } from "@/lib/format";
import { site } from "@/lib/site";

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string; field?: string };

const email = z.string().trim().toLowerCase().email("Enter a valid email address.").max(200);
const optionalEmail = z.union([z.literal(""), email]).optional().transform((v) => v || null);

function reference() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(8);
  return "DC-" + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

const firstError = (e: z.ZodError) => ({ error: e.issues[0]?.message ?? "Please check the form.", field: String(e.issues[0]?.path[0] ?? "") });

/* ----------------------------------------------------------------------------- donations */

const donationSchema = z.object({
  causeSlug: z.string().min(1).max(120),
  amountUsd: z.coerce.number().min(1, "The minimum donation is $1.00.").max(100_000_000),
  frequency: z.enum(["one_time", "monthly"]),
  amplify: z.coerce.boolean(),
  coinKey: z.string().min(1).max(12),
  txid: z.string().trim().min(1, "Enter your transaction ID.").max(300),
  email: optionalEmail,
  message: z.string().trim().max(1000).optional().transform((v) => v || null),
  website: z.string().max(0).optional(), // honeypot
});

export async function submitDonation(input: z.input<typeof donationSchema>): Promise<
  ActionResult<{ reference: string; createdAt: string }>
> {
  const parsed = donationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstError(parsed.error) };
  const d = parsed.data;
  if (d.frequency === "monthly" && !d.email) {
    return { ok: false, error: "Add an email so we can send your monthly reminder.", field: "email" };
  }
  if (!(await rateLimit("donation", 12, 3600))) {
    return { ok: false, error: "Too many submissions from your connection. Please try again in a while." };
  }

  const db = await getDb();
  const [[cause], [coin]] = await Promise.all([
    db.select({ name: schema.causes.name }).from(schema.causes).where(and(eq(schema.causes.slug, d.causeSlug), eq(schema.causes.published, true))),
    db.select().from(schema.coins).where(and(eq(schema.coins.key, d.coinKey), eq(schema.coins.enabled, true), ne(schema.coins.address, ""))),
  ]);
  if (!cause) return { ok: false, error: "That cause is no longer available. Please choose another." };
  if (!coin) return { ok: false, error: "That cryptocurrency is not currently accepted." };

  const txid = normalizeTxid(d.txid, coin.txFormat);
  const problem = txidProblem(txid, coin);
  if (problem) return { ok: false, error: problem, field: "txid" };

  const [dupe] = await db
    .select({ reference: schema.donations.reference })
    .from(schema.donations)
    .where(and(eq(schema.donations.coinKey, coin.key), eq(schema.donations.txid, txid)));
  if (dupe) {
    return {
      ok: false,
      field: "txid",
      error: `This transaction ID was already submitted (reference ${dupe.reference}). Track it on the Track a donation page.`,
    };
  }

  const ref = reference();
  const [row] = await db
    .insert(schema.donations)
    .values({
      reference: ref,
      causeSlug: d.causeSlug,
      causeName: cause.name,
      amountUsd: d.amountUsd.toFixed(2),
      amplify: d.amplify,
      frequency: d.frequency,
      coinKey: coin.key,
      address: coin.address,
      txid,
      email: d.email,
      message: d.message,
    })
    .returning({ createdAt: schema.donations.createdAt });

  const total = d.amplify ? d.amountUsd * 1.05 : d.amountUsd;
  const rows: [string, string][] = [
    ["Reference", ref],
    ["Cause", cause.name],
    ["Amount entered", `${money2(d.amountUsd)}${d.amplify ? ` + 5% Amplify (${money2(total)} total)` : ""}`],
    ["Frequency", d.frequency === "monthly" ? "Monthly (reminder)" : "One-time"],
    ["Coin", `${coin.label} (${coin.network})`],
    ["TXID", txid],
    ["Explorer", explorerUrl(coin.explorer, txid)],
    ["Donor email", d.email ?? "—"],
    ["Message", d.message ?? "—"],
  ];
  await Promise.all([
    sendMail({
      to: notifyAddress(),
      subject: `New donation ${ref}: ${money2(d.amountUsd)} in ${coin.ticker} → ${cause.name}`,
      text: rows.map(([k, v]) => `${k}: ${v}`).join("\n") + `\n\nReview in the dashboard: ${site.url}/admin/donations/`,
      html: emailHtml("New donation to verify", rows, "A donor has submitted a transaction for verification."),
      replyTo: d.email ?? undefined,
    }),
    d.email
      ? sendMail({
          to: d.email,
          subject: `We’ve received your donation confirmation (${ref})`,
          text: `Thank you. We’ve recorded your donation to ${cause.name}.\n\nReference: ${ref}\nStatus: Pending verification\n\nOur team will check your transaction on the blockchain. Once it’s verified we’ll email your official receipt.\n\nTrack it any time: ${site.url}/track/?ref=${ref}`,
          html: emailHtml(
            "Thank you — your donation is submitted",
            [["Reference", ref], ["Cause", cause.name], ["Coin", `${coin.label} (${coin.network})`], ["Status", "Pending verification"]],
            "We’ve recorded your donation. Keep this email until your official receipt arrives.",
            `Our team checks your transaction on the blockchain. Once it’s verified we email your official receipt with our EIN. Track it any time at ${site.url}/track/?ref=${ref}`,
          ),
        })
      : Promise.resolve(true),
  ]);

  return { ok: true, reference: ref, createdAt: row.createdAt.toISOString() };
}

export async function addReceiptEmail(input: { reference: string; email: string }): Promise<ActionResult> {
  const parsed = z.object({ reference: z.string().regex(/^DC-[A-Z0-9]{8}$/), email }).safeParse(input);
  if (!parsed.success) return { ok: false, ...firstError(parsed.error) };
  if (!(await rateLimit("receipt-email", 10, 3600))) return { ok: false, error: "Please try again later." };
  const db = await getDb();
  const updated = await db
    .update(schema.donations)
    .set({ email: parsed.data.email })
    .where(and(eq(schema.donations.reference, parsed.data.reference), isNull(schema.donations.email)))
    .returning({ ref: schema.donations.reference });
  if (!updated.length) return { ok: false, error: "We couldn’t add an email to that donation." };
  return { ok: true };
}

/**
 * A donor sends a screenshot of their transfer so staff can check it against the chain (D-27).
 * Called with FormData { reference, proof }. The reference is the secret that identifies the donation,
 * exactly as on the track page. Staff still verify on-chain; the image never confirms anything by itself.
 */
export async function uploadDonationProof(form: FormData): Promise<ActionResult<{ count: number }>> {
  const ref = String(form.get("reference") ?? "").trim().toUpperCase();
  const file = form.get("proof");
  if (!/^DC-[A-Z0-9]{8}$/.test(ref)) return { ok: false, error: "We couldn’t match that to a donation." };
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose a screenshot to upload.", field: "proof" };
  if (file.size > MAX_PROOF_BYTES) return { ok: false, error: "That file is over 5 MB. Please send a smaller screenshot.", field: "proof" };
  if (!(await rateLimit("donation-proof", 10, 3600))) return { ok: false, error: "Too many uploads from your connection. Please try again in a while." };

  const bytes = Buffer.from(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) return { ok: false, error: "Upload a screenshot as a JPEG, PNG or WebP image.", field: "proof" };

  const db = await getDb();
  const [d] = await db
    .select({ id: schema.donations.id, status: schema.donations.status, causeName: schema.donations.causeName, amountUsd: schema.donations.amountUsd, coinKey: schema.donations.coinKey })
    .from(schema.donations)
    .where(eq(schema.donations.reference, ref));
  if (!d) return { ok: false, error: "We couldn’t match that to a donation." };
  if (d.status === "confirmed") return { ok: false, error: "This donation is already verified, so there’s nothing more to send." };

  const [{ n }] = await db.select({ n: count() }).from(schema.donationProofs).where(eq(schema.donationProofs.donationId, d.id));
  if (n >= MAX_PROOFS_PER_DONATION) return { ok: false, error: `You’ve already sent ${MAX_PROOFS_PER_DONATION} screenshots for this donation. Contact us if you need to send more.` };

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  await db.insert(schema.donationProofs).values({ donationId: d.id, mime: kind.mime, size: bytes.byteLength, sha256, data: bytes });

  await sendMail({
    to: notifyAddress(),
    subject: `Screenshot received for ${ref}`,
    text: `A donor sent a screenshot for ${ref} (${money2(d.amountUsd)} in ${d.coinKey.toUpperCase()} → ${d.causeName}).

Review it on the donation page: ${site.url}/admin/donations/`,
    html: emailHtml(
      "Screenshot received",
      [["Reference", ref], ["Cause", d.causeName], ["Amount entered", `${money2(d.amountUsd)} in ${d.coinKey.toUpperCase()}`], ["Screenshots", String(n + 1)]],
      "A donor sent a screenshot of their transfer. Open the donation in the dashboard to compare it with the transaction.",
    ),
  });
  return { ok: true, count: n + 1 };
}

/* ----------------------------------------------------------------------------- contact */

const contactSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(120),
  email,
  topic: z.string().trim().min(1).max(60),
  message: z.string().trim().min(5, "Please write a short message.").max(5000),
  website: z.string().max(0).optional(),
});

export async function submitContact(_prev: unknown, form: FormData): Promise<ActionResult> {
  const parsed = contactSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, ...firstError(parsed.error) };
  if (!(await rateLimit("contact", 5, 3600))) return { ok: false, error: "Too many messages. Please email us directly." };
  const m = parsed.data;
  const db = await getDb();
  await db.insert(schema.messages).values({ name: m.name, email: m.email, topic: m.topic, message: m.message });
  await sendMail({
    to: notifyAddress(),
    replyTo: m.email,
    subject: `[Contact] ${m.topic} — ${m.name}`,
    text: `From: ${m.name} <${m.email}>\nTopic: ${m.topic}\n\n${m.message}`,
    html: emailHtml(`New message: ${m.topic}`, [["From", `${m.name} <${m.email}>`], ["Topic", m.topic], ["Message", m.message]]),
  });
  return { ok: true };
}

/* ----------------------------------------------------------------------------- nonprofit application */

const applicationSchema = z.object({
  orgName: z.string().trim().min(2, "Enter the organization name.").max(200),
  country: z.string().trim().min(2, "Enter the country of registration.").max(100),
  registration: z.string().trim().max(120).optional().transform((v) => v || null),
  website: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => v || null),
  category: z.string().trim().max(80).optional().transform((v) => v || null),
  contactName: z.string().trim().min(1, "Enter your name.").max(120),
  email,
  description: z.string().trim().min(30, "Tell us a little more about the cause (30+ characters).").max(6000),
  company: z.string().max(0).optional(), // honeypot
});

export async function submitApplication(_prev: unknown, form: FormData): Promise<ActionResult> {
  const parsed = applicationSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, ...firstError(parsed.error) };
  if (!(await rateLimit("apply", 3, 3600))) return { ok: false, error: "Too many applications. Please email us directly." };
  const { company: _hp, ...a } = parsed.data;
  const db = await getDb();
  await db.insert(schema.applications).values(a);
  const rows: [string, string][] = [
    ["Organization", a.orgName],
    ["Country", a.country],
    ["Registration / EIN", a.registration ?? "—"],
    ["Website", a.website ?? "—"],
    ["Category", a.category ?? "—"],
    ["Contact", `${a.contactName} <${a.email}>`],
    ["Description", a.description],
  ];
  await Promise.all([
    sendMail({
      to: notifyAddress(),
      replyTo: a.email,
      subject: `[Application] ${a.orgName} (${a.country})`,
      text: rows.map(([k, v]) => `${k}: ${v}`).join("\n"),
      html: emailHtml("New nonprofit application", rows),
    }),
    sendMail({
      to: a.email,
      subject: "We’ve received your DonatewithCrypto application",
      text: `Hi ${a.contactName},\n\nThanks for applying to list ${a.orgName} on DonatewithCrypto. Reviews usually take two to three weeks; we’ll email you if we need anything else.\n\n— The DonatewithCrypto team`,
      html: emailHtml(
        "Application received",
        [["Organization", a.orgName], ["Country", a.country]],
        `Hi ${a.contactName}, thanks for applying to list your cause on DonatewithCrypto.`,
        "Reviews usually take two to three weeks. We’ll email you if we need anything else.",
      ),
    }),
  ]);
  return { ok: true };
}

/* ----------------------------------------------------------------------------- newsletter */

export async function subscribe(_prev: unknown, form: FormData): Promise<ActionResult> {
  const parsed = z.object({ email, hp: z.string().max(0).optional() }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, ...firstError(parsed.error) };
  if (!(await rateLimit("subscribe", 5, 3600))) return { ok: false, error: "Please try again later." };
  const db = await getDb();
  await db.insert(schema.subscribers).values({ email: parsed.data.email }).onConflictDoNothing();
  return { ok: true };
}
