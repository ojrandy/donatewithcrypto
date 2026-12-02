// /donate/ (P-21): live runs the donate flow inline on the homepage; this page is where /?cause=<slug>
// deep links land (301, D-06) and where cause pages link. It shows the same live donate card, in the
// homepage hero's layout, so the flow looks identical wherever it runs.
import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { getDonateData, getSiteStats } from "@/lib/data";
import { DonateWidget } from "@/components/donate/donate-widget";
import { moneyShort } from "@/lib/format";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Donate Crypto Now",
  description:
    "Choose a vetted cause, send Bitcoin, Ethereum, USDT or six other coins to our verified wallet, and confirm with your transaction ID. No platform fee.",
  alternates: { canonical: "/donate/" },
};

async function Card({ searchParams }: { searchParams: PageProps<"/donate">["searchParams"] }) {
  const [data, sp] = await Promise.all([getDonateData(), searchParams]);
  const cause = typeof sp.cause === "string" ? sp.cause : null;
  return <DonateWidget data={data} siteUrl={site.url} initialCause={cause} />;
}

export default async function DonatePage({ searchParams }: PageProps<"/donate">) {
  const stats = await getSiteStats();
  return (
    <div className="entry-content">
      <div className="elementor">
        <div className="dc-root">
          <section className="dc-wrap dc-hero">
            <div className="dc-hero-content">
              <div className="dc-hero-eyebrow">Give crypto directly to causes worldwide</div>
              <h1>Ready to donate?</h1>
              <p className="dc-lede">
                Pick a cause, send crypto to our verified wallet, and confirm with your transaction ID. No account required, no
                platform fee, and no card network or payment processor in between.
              </p>
              <div className="dc-hero-stats">
                <div>
                  <div className="dc-stat-num">{moneyShort(stats.totalDonated)}</div>
                  <div className="dc-stat-label">Donated through DonatewithCrypto since {stats.sinceYear}</div>
                </div>
                <div>
                  <div className="dc-stat-num">{stats.causes}</div>
                  <div className="dc-stat-label">Causes listed</div>
                </div>
                <div>
                  <div className="dc-stat-num">{stats.countries}</div>
                  <div className="dc-stat-label">Countries reached</div>
                </div>
                <div>
                  <div className="dc-stat-num">{stats.feePercent}%</div>
                  <div className="dc-stat-label">Platform fee</div>
                </div>
              </div>
              <Link href="/guides/how-to-donate-crypto/" className="dc-trust-link" style={{ marginTop: 14 }}>
                Read the step-by-step guide →
              </Link>
            </div>
            <Suspense fallback={<div className="dc-donate-card" id="dcDonateCard" style={{ minHeight: 520 }} />}>
              <Card searchParams={searchParams} />
            </Suspense>
          </section>
        </div>
      </div>
    </div>
  );
}
