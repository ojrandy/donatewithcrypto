import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { eq, or } from "drizzle-orm";
import { CheckCircle2, Clock, Search, XCircle } from "lucide-react";
import { getDb, schema } from "@/lib/db";
import { PageHero } from "@/components/ui";
import { dateTime, money2 } from "@/lib/format";

export const metadata: Metadata = {
  title: "Track a Donation",
  description: "Check the status of your crypto donation with your DonateCrypto reference or transaction ID.",
  alternates: { canonical: "/track/" },
  robots: { index: true, follow: true },
};

export default function TrackPage({ searchParams }: PageProps<"/track">) {
  return (
    <>
      <PageHero
        eyebrow="My donations"
        title="Track a donation"
        lede="Enter the reference from your confirmation (it starts with DC-) or the transaction ID you submitted. Donations show as Pending until our team verifies them on the blockchain."
        crumbs={[{ href: "/track/", label: "Track a donation" }]}
      />
      <div className="container-x max-w-3xl py-12 sm:py-16">
        <Suspense fallback={<TrackForm />}>
          <TrackResult searchParams={searchParams} />
        </Suspense>
        <p className="mt-10 text-sm leading-relaxed text-muted">
          Lost your reference? Your confirmation email contains it. Otherwise{" "}
          <Link href="/contact/" className="link">
            contact us
          </Link>{" "}
          with the coin, approximate amount and date and we’ll find it. See also{" "}
          <Link href="/guides/find-transaction-id/" className="link">
            how to find your transaction ID
          </Link>
          .
        </p>
      </div>
    </>
  );
}

function TrackForm({ value = "" }: { value?: string }) {
  return (
    <form method="get" action="/track/" className="card flex flex-col gap-3 p-4 sm:flex-row">
      <label htmlFor="ref" className="sr-only">
        Reference or transaction ID
      </label>
      <input
        id="ref"
        name="ref"
        defaultValue={value}
        required
        spellCheck={false}
        autoComplete="off"
        placeholder="DC-XXXXXXXX or transaction ID"
        className="field font-mono"
      />
      <button type="submit" className="btn btn-dark">
        <Search size={17} /> Check status
      </button>
    </form>
  );
}

async function TrackResult({ searchParams }: { searchParams: PageProps<"/track">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const raw =(Array.isArray(sp.ref) ? sp.ref[0] : sp.ref)?.trim().slice(0, 200) ?? "";
  if (!raw) return <TrackForm />;

  const db = await getDb();
  const ref = raw.toUpperCase();
  const tx = raw.toLowerCase().startsWith("0x") ? raw.toLowerCase() : raw;
  const [d] = await db
    .select({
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
        <p role="alert" className="mt-6 rounded-xl bg-warn-bg p-4 text-ink-2">
          We couldn’t find a donation with that reference or transaction ID. Check for typos — references look like{" "}
          <span className="font-mono">DC-7KQ2M9XA</span>.
        </p>
      </>
    );
  }

  const status = {
    pending: { icon: Clock, label: "Pending verification", cls: "bg-warn-bg text-warn", text: "Our team is checking this transaction on the blockchain. You’ll get your official receipt by email once it’s verified." },
    confirmed: { icon: CheckCircle2, label: "Confirmed", cls: "bg-success-bg text-success", text: "Verified on-chain and recorded against your cause. Funds are sent to the partner organization within 24 hours of confirmation." },
    rejected: { icon: XCircle, label: "Not verified", cls: "bg-danger-bg text-danger", text: "We couldn’t verify this transaction. Please contact us with your reference so we can look into it." },
  }[d.status];
  const Icon = status.icon;

  return (
    <>
      <TrackForm value={raw} />
      <section className="card mt-6 p-6 sm:p-8" aria-live="polite">
        <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold ${status.cls}`}>
          <Icon size={17} /> {status.label}
        </span>
        <p className="mt-4 text-ink-2">{status.text}</p>
        <dl className="mt-6 grid gap-4 border-t border-line pt-6 sm:grid-cols-2">
          {[
            ["Reference", d.reference],
            ["Cause", d.causeName],
            ["Amount entered", `${money2(d.amountUsd)} in ${d.coinKey.toUpperCase()}`],
            ["Submitted", dateTime(d.createdAt)],
            ...(d.confirmedAt ? [["Confirmed", dateTime(d.confirmedAt)]] : []),
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{k}</dt>
              <dd className="mt-1 font-semibold text-ink">{v}</dd>
            </div>
          ))}
        </dl>
        <Link href={`/cause/${d.causeSlug}/`} className="link mt-6 inline-block">
          View the cause →
        </Link>
      </section>
    </>
  );
}
