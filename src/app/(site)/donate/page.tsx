import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { BadgeCheck, Coins, Link2, ShieldCheck } from "lucide-react";
import { getDonateData, getSiteStats } from "@/lib/data";
import { DonateWidget } from "@/components/donate/donate-widget";
import { Breadcrumbs } from "@/components/ui";
import { num } from "@/lib/format";

export const metadata: Metadata = {
  title: "Donate Crypto Now",
  description:
    "Choose a vetted cause, send Bitcoin, Ethereum, USDT or six other coins to our verified wallet, and confirm with your transaction ID. No platform fee.",
  alternates: { canonical: "/donate/" },
};

export default async function DonatePage() {
  const [data, stats] = await Promise.all([getDonateData(), getSiteStats()]);
  return (
    <div className="bg-cream/50">
      <div className="container-x py-10 sm:py-14">
        <Breadcrumbs items={[{ href: "/donate/", label: "Donate" }]} />
        <div className="grid gap-10 lg:grid-cols-[1fr_340px]">
          <div>
            <h1 className="display text-4xl text-ink sm:text-5xl">Ready to donate?</h1>
            <p className="mt-3 max-w-2xl text-lg text-ink-2">
              Pick a cause, send crypto to our verified wallet, and confirm with your transaction ID. It takes about two
              minutes.
            </p>
            <div className="mt-8">
              <Suspense fallback={<div className="card h-[520px] animate-pulse" />}>
                <DonateWidget data={data} />
              </Suspense>
            </div>
          </div>
          <aside className="space-y-4 lg:pt-28">
            {[
              { icon: ShieldCheck, title: `${stats.causes} reviewed causes`, text: "Every cause and partner is checked before it’s listed." },
              { icon: Coins, title: "0% platform fee", text: "Only the blockchain’s own network fee applies." },
              { icon: Link2, title: "Traceable on-chain", text: "Every confirmed gift can be verified on a public explorer." },
              { icon: BadgeCheck, title: "Tax receipt by email", text: "Global Relief Group is a US 501(c)(3), EIN 27-3281810." },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="card flex gap-4 p-5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-warn-bg text-amber-deep">
                  <Icon size={20} />
                </span>
                <div>
                  <p className="font-bold text-ink">{title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{text}</p>
                </div>
              </div>
            ))}
            <p className="px-1 text-sm text-muted">
              {num(stats.donors)} donors have given through DonateCrypto. Questions?{" "}
              <Link href="/guides/how-to-donate-crypto/" className="link">
                Read the step-by-step guide
              </Link>
              .
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
