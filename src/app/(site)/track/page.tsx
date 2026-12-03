// Track a donation (P-34, T-036; F-02). No live equivalent (live's "My donations" needed an account,
// D-03), so it's built from the live dcg template's own classes (dcg.css): frame, filter box, white
// panel, details table, warn box, "Keep reading" pills (D-20).
import "@/styles/dc/dcg-parts.css";
import "@/styles/dc/dcg.css";
import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { count, eq, or } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { dateTime, money2 } from "@/lib/format";
import { ProofUpload } from "@/components/donate/proof-upload";

export const metadata: Metadata = {
  title: "Track a Donation",
  description: "Check the status of your crypto donation with your DonatewithCrypto reference or transaction ID.",
  alternates: { canonical: "/track/" },
  robots: { index: true, follow: true },
};

export default function TrackPage({ searchParams }: PageProps<"/track">) {
  return (
    <div className="dc-guide-page">
      <article className="page ast-article-single">
        <div className="entry-content clear">
          <div className="dcg-root">
            <div className="dcg-wrap dcg-track">
              <div className="dcg-eyebrow">My donations</div>
              <h1 className="dcg-title">Track a donation</h1>
              <p className="dcg-lede">
                Enter the reference from your confirmation (it starts with DC-) or the transaction ID you submitted. Donations
                show as Pending until our team verifies them on the blockchain.
              </p>
              <div className="dcg-body">
                <Suspense fallback={<TrackForm />}>
                  <TrackResult searchParams={searchParams} />
                </Suspense>
                <p>
                  Lost your reference? Your confirmation email contains it. Otherwise{" "}
                  <Link href="/contact/">contact us</Link> with the coin, approximate amount and date and we’ll find it.
                </p>
              </div>
              <div className="dcg-note">
                <h2>Keep reading</h2>
                <div className="dcg-pills">
                  <Link href="/guides/find-transaction-id/">How to Find Your Transaction ID (TXID) After Donating Crypto</Link>
                  <Link href="/guides/verify-crypto-donation/">How to Verify Your Crypto Donation</Link>
                  <Link href="/guides/what-happens-to-your-donation/">What Happens to Your Donation</Link>
                  <Link href="/faq/">FAQ</Link>
                </div>
              </div>
              <div className="dcg-cta">
                <Link href="/donate/">Browse causes to support &rarr;</Link>
              </div>
              <div className="dcg-report">
                <Link href="/contact/">Still have a question? Contact us &rarr;</Link>
              </div>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}

function TrackForm({ value = "" }: { value?: string }) {
  return (
    <form method="get" action="/track/" className="dcg-filter">
      <label htmlFor="ref">Reference or transaction ID</label>
      <div className="dcg-track-row">
        <input
          id="ref"
          name="ref"
          defaultValue={value}
          required
          spellCheck={false}
          autoComplete="off"
          placeholder="DC-XXXXXXXX or transaction ID"
        />
        <button type="submit" className="dcg-track-go">
          Check status
        </button>
      </div>
    </form>
  );
}

const STATUS = {
  pending: {
    label: "Pending verification",
    text: "Our team is checking this transaction on the blockchain. You’ll get your official receipt by email once it’s verified.",
  },
  confirmed: {
    label: "Confirmed",
    text: "Verified on-chain and recorded against your cause. Funds are sent to the partner organization within 24 hours of confirmation.",
  },
  rejected: {
    label: "Not verified",
    text: "We couldn’t verify this transaction. Please contact us with your reference so we can look into it.",
  },
} as const;

async function TrackResult({ searchParams }: { searchParams: PageProps<"/track">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const raw = (Array.isArray(sp.ref) ? sp.ref[0] : sp.ref)?.trim().slice(0, 200) ?? "";
  if (!raw) return <TrackForm />;

  const db = await getDb();
  const ref = raw.toUpperCase();
  const tx = raw.toLowerCase().startsWith("0x") ? raw.toLowerCase() : raw;
  const [d] = await db
    .select({
      id: schema.donations.id,
      reference: schema.donations.reference,
      causeName: schema.donations.causeName,
      causeSlug: schema.donations.causeSlug,
      amountUsd: schema.donations.amountUsd,
      coinKey: schema.donations.coinKey,
      status: schema.donations.status,
      createdAt: schema.donations.createdAt,
      confirmedAt: schema.donations.confirmedAt,
    })
    .from(schema.donations)
    .where(or(eq(schema.donations.reference, ref), eq(schema.donations.txid, tx)))
    .limit(1);

  if (!d) {
    return (
      <>
        <TrackForm value={raw} />
        <div className="dcg-warn" role="alert">
          <p className="dcg-label">No donation found</p>
          <p>
            We couldn’t find a donation with that reference or transaction ID. Check for typos — references look like{" "}
            <code>DC-7KQ2M9XA</code>.
          </p>
        </div>
      </>
    );
  }

  const status = STATUS[d.status];
  // The reference is the donor's secret; a transaction ID is public on-chain, so uploads only when they looked it up by reference.
  const canSendProof = d.status !== "confirmed" && d.reference === ref;
  const [{ n: proofCount }] = canSendProof
    ? await db.select({ n: count() }).from(schema.donationProofs).where(eq(schema.donationProofs.donationId, d.id))
    : [{ n: 0 }];
  const rows: [string, string][] = [
    ["Status", status.label],
    ["Reference", d.reference],
    ["Cause", d.causeName],
    ["Amount entered", `${money2(d.amountUsd)} in ${d.coinKey.toUpperCase()}`],
    ["Submitted", dateTime(d.createdAt)],
    ...(d.confirmedAt ? ([["Confirmed", dateTime(d.confirmedAt)]] as [string, string][]) : []),
  ];

  return (
    <>
      <TrackForm value={raw} />
      <div className={`dcg-panel dcg-track-${d.status}`} aria-live="polite">
        <p className="dcg-label">{status.label}</p>
        <p>{status.text}</p>
      </div>
      <figure className="wp-block-table">
        <table>
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k}>
                <td>{k}</td>
                <td>{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figure>
      {canSendProof && (
        <ProofUpload
          reference={d.reference}
          initialCount={proofCount}
          boxClass="dcg-panel"
          buttonClass="dcg-track-go"
          errorClass="dcg-warn"
        />
      )}
      <p>
        <Link href={`/cause/${d.causeSlug}/`}>View the cause &rarr;</Link>
      </p>
    </>
  );
}
