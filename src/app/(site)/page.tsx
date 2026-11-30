import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, BadgeCheck, CheckCircle2, Globe2, HandCoins, ShieldCheck } from "lucide-react";
import { getCategories, getCauseSummaries, getCountries, getDonateData, getSiteStats } from "@/lib/data";
import { getRelatedOrgs } from "@/lib/content";
import { featuredCountries, homeFaq, howItWorks, vettingChecks, whyCrypto } from "@/lib/home-copy";
import { DonateWidget } from "@/components/donate/donate-widget";
import { ArrowLink, CategoryIcon, JsonLd, SectionHeading } from "@/components/ui";
import { money, moneyShort, num } from "@/lib/format";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: "DonateCrypto — Donate Crypto to Vetted Causes Worldwide | 0% Platform Fee" },
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const [stats, categories, causes, countries, donateData, orgs] = await Promise.all([
    getSiteStats(),
    getCategories(),
    getCauseSummaries(),
    getCountries(),
    getDonateData(),
    getRelatedOrgs(),
  ]);
  const countByCat = new Map<string, number>();
  for (const c of causes) countByCat.set(c.categorySlug, (countByCat.get(c.categorySlug) ?? 0) + 1);
  const countByCountry = new Map<string, number>();
  for (const c of causes) countByCountry.set(c.countrySlug, (countByCountry.get(c.countrySlug) ?? 0) + 1);
  const featured = featuredCountries
    .map((s) => countries.find((c) => c.slug === s))
    .filter((c): c is NonNullable<typeof c> => !!c);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          "@id": `${site.url}/#website`,
          url: `${site.url}/`,
          name: site.name,
          description: site.tagline,
          publisher: { "@id": `${site.url}/#organization` },
        }}
      />

      {/* ------------------------------------------------------------ hero */}
      <section className="relative overflow-hidden bg-navy text-white">
        <div aria-hidden className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(circle_at_1px_1px,#fff_1px,transparent_0)] [background-size:28px_28px]" />
        <div aria-hidden className="absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-amber/20 blur-3xl" />
        <div className="container-x relative grid items-center gap-12 py-16 sm:py-20 lg:grid-cols-[1.15fr_1fr] lg:py-24">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-sm font-medium text-white/85">
              <BadgeCheck size={16} className="text-amber-2" />A program of Global Relief Group · US 501(c)(3)
            </p>
            <h1 className="display mt-6 text-balance text-[2.6rem] sm:text-6xl lg:text-[4.1rem]">
              Your crypto can reach the cause you <em className="font-medium text-amber-2 not-italic">actually care about.</em>
            </h1>
            <p className="mt-6 max-w-xl text-pretty text-lg leading-relaxed text-white/75">
              Search hundreds of vetted causes across education, health, disaster relief and more — pick one, send crypto
              to our verified wallet, and confirm with your transaction ID. No platform fee, and every gift is recorded
              against the cause you chose.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="#donate" className="btn btn-primary px-6 py-4 text-base">
                Donate now <ArrowRight size={18} />
              </Link>
              <Link href="/causes/" className="btn btn-light px-6 py-4 text-base">
                Browse {stats.causes} causes
              </Link>
            </div>
          </div>

          <div className="relative">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[1.75rem] shadow-2xl ring-1 ring-white/10">
              <Image
                src="/brand/kids-community.jpg"
                alt="A group of diverse children laughing together outdoors, representing the communities behind DonateCrypto's causes"
                fill
                priority
                sizes="(min-width: 1024px) 520px, 100vw"
                className="object-cover"
              />
            </div>
            <div className="absolute -bottom-6 left-4 right-4 rounded-2xl bg-white p-4 text-ink shadow-lift sm:left-auto sm:right-[-12px] sm:w-[300px]">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Traceable by design</p>
              <p className="mt-2 font-mono text-sm">0x7a9f…c31e</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-success">
                <CheckCircle2 size={16} /> Confirmed on-chain
              </p>
              <p className="mt-1 text-sm text-muted">Community Well Project · Mali</p>
              <p className="mt-2 text-[0.7rem] text-faint">Illustration of a confirmed donation record</p>
            </div>
          </div>
        </div>

        <div className="relative border-t border-white/10 bg-navy-2/60">
          <dl className="container-x grid grid-cols-2 gap-6 py-8 md:grid-cols-4">
            {[
              [moneyShort(stats.totalDonated), `Donated through DonateCrypto since ${stats.sinceYear}`],
              [num(stats.causes), "Causes listed"],
              [num(stats.countries), "Countries reached"],
              ["100%", "Causes reviewed before listing"],
            ].map(([n, l]) => (
              <div key={l}>
                <dt className="sr-only">{l}</dt>
                <dd className="display text-3xl text-white sm:text-4xl">{n}</dd>
                <dd className="mt-1 text-sm text-white/65">{l}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ------------------------------------------------------------ donate widget */}
      <section id="donate" className="scroll-mt-20 bg-cream/60 py-16 sm:py-24">
        <div className="container-x grid gap-10 lg:grid-cols-[360px_1fr]">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <p className="eyebrow">Give in about two minutes</p>
            <h2 className="display mt-3 text-4xl text-ink sm:text-5xl">Ready to donate?</h2>
            <p className="mt-4 text-lg leading-relaxed text-ink-2">
              No account required, no platform fee, and no card network or payment processor in between.
            </p>
            <div className="mt-6 flex items-center gap-3">
              <Image src="/brand/grg-logo.png" alt="Global Relief Group" width={52} height={52} className="rounded-xl bg-white p-1 ring-1 ring-line" />
              <p className="text-sm text-muted">
                A program of <strong className="text-ink">Global Relief Group</strong>, a US 501(c)(3) since 1999.
              </p>
            </div>
            <p className="mt-6 rounded-2xl border border-line bg-white p-4 text-sm leading-relaxed text-ink-2">
              <strong className="text-ink">US donors:</strong> the IRS treats crypto as property. If your gift is worth more
              than $5,000 and you plan to claim a deduction, you’ll generally need a qualified appraisal and IRS Form 8283 —{" "}
              <Link href="/contact/" className="link">
                contact us
              </Link>{" "}
              and we’ll help with our part of it.
            </p>
          </div>
          <Suspense fallback={<div className="card h-[560px] animate-pulse" />}>
            <DonateWidget data={donateData} compact />
          </Suspense>
        </div>
      </section>

      {/* ------------------------------------------------------------ how it works */}
      <section id="how-it-works" className="py-16 sm:py-24">
        <div className="container-x">
          <SectionHeading
            eyebrow="How it works"
            title="How giving crypto here actually works"
            lede="No account required, no platform fee, and no card network or payment processor in between."
          />
          <ol className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {howItWorks.map((s, i) => (
              <li key={s.title} className="card relative p-6">
                <span className="display text-5xl text-amber/60">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-4 text-lg font-bold text-ink">{s.title}</h3>
                <p className="mt-2 leading-relaxed text-ink-2">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ------------------------------------------------------------ vetting */}
      <section className="bg-navy py-16 text-white sm:py-24">
        <div className="container-x grid gap-12 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <SectionHeading
              light
              eyebrow="Trust & transparency"
              title="How we make sure your gift reaches somewhere real"
              lede={`"100% of causes reviewed" is a number you'll see on this page — here's what actually sits behind it: the checks a cause has to pass before it's ever listed, and what happens to your money once it's confirmed.`}
            />
            <div className="mt-8 space-y-4 text-white/75">
              <h3 className="text-lg font-bold text-white">Where your donation actually goes</h3>
              <p className="leading-relaxed">
                When you send crypto here, it goes directly into our verified wallet for that currency — no card network, no
                payment processor, and no platform fee taken from any gift. Causes that share a currency share that
                address; it&apos;s your donation record, not a separate wallet, that ties your gift to the specific cause you
                picked.
              </p>
              <p className="leading-relaxed">
                Within 24 hours of our team confirming your donation on the blockchain, we convert it and send it by bank
                transfer to the registered bank account of the cause’s partner organization. The cause’s total on its page
                goes up as soon as your gift is confirmed, and our{" "}
                <Link href="/impact/" className="font-semibold text-amber-2 hover:underline">
                  Impact &amp; Annual Report
                </Link>{" "}
                shows every country and cause.
              </p>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold">
              <Link href="/how-we-vet-causes/" className="text-amber-2 hover:underline">
                Read the full breakdown of how we vet causes →
              </Link>
              <Link href="/about/" className="text-amber-2 hover:underline">
                Learn who we are →
              </Link>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {vettingChecks.map((c, i) => (
              <div key={c.title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-amber text-sm font-bold text-ink">{i + 1}</span>
                <h3 className="mt-4 text-lg font-bold text-white">{c.title}</h3>
                <p className="mt-2 text-[0.95rem] leading-relaxed text-white/70">{c.text}</p>
              </div>
            ))}
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 sm:col-span-2">
              <h3 className="font-bold text-white">What this review does not do</h3>
              <p className="mt-2 text-[0.95rem] leading-relaxed text-white/70">
                We don&apos;t audit each organization&apos;s internal financials the way a large platform with dedicated
                compliance staff might, and we don&apos;t independently verify on-the-ground program outcomes after a
                donation is sent. On-chain traceability means anyone can confirm a donation reached the address we published
                — it doesn&apos;t, by itself, verify how a recipient organization used those funds afterward. We&apos;d
                rather say that plainly than imply a guarantee we can&apos;t back up.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ stat strip */}
      <section className="border-b border-line bg-white">
        <dl className="container-x grid grid-cols-2 divide-line py-10 md:grid-cols-4 md:divide-x">
          {[
            [num(stats.causes), `Active causes across ${stats.categories} categories`],
            [num(stats.coins), "Cryptocurrencies accepted"],
            ["0%", "Platform fee — every cause gets the full gift"],
            ["On-chain", "Every confirmed donation is publicly traceable"],
          ].map(([n, l]) => (
            <div key={l} className="px-2 py-3 md:px-6">
              <dd className="display text-3xl text-ink">{n}</dd>
              <dt className="mt-1 text-sm text-muted">{l}</dt>
            </div>
          ))}
        </dl>
      </section>

      {/* ------------------------------------------------------------ direct & borderless */}
      <section className="py-16 sm:py-24">
        <div className="container-x grid items-center gap-12 lg:grid-cols-2">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[1.75rem]">
            <Image
              src="/brand/hands.jpg"
              alt="A diverse circle of donors and volunteers joining hands, representing donors connected directly to causes worldwide"
              fill
              sizes="(min-width: 1024px) 560px, 100vw"
              className="object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy/90 to-transparent p-6 pt-20 text-white">
              <p className="eyebrow text-amber-2">Direct &amp; borderless</p>
              <p className="display mt-1 text-2xl">No middleman between you and the cause.</p>
            </div>
          </div>
          <div>
            <SectionHeading title="Every gift moves straight onto the blockchain — no card network in between." />
            <p className="mt-5 text-lg leading-relaxed text-ink-2">
              There&apos;s no Visa, Stripe, or PayPal sitting between you and us — you send crypto directly, the same direct,
              borderless connection this photo shows, just running on a blockchain instead of a handshake. We receive it on
              behalf of the cause you picked, into our verified wallet for that currency; causes sharing a currency share
              that address, and it&apos;s your donation record — not a separate wallet — that ties your gift to the
              specific cause.
            </p>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2">
              {whyCrypto.map((w) => (
                <li key={w.title} className="flex gap-3">
                  <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-success" />
                  <p className="text-[0.95rem] leading-relaxed text-ink-2">
                    <strong className="text-ink">{w.title}</strong> {w.text}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ categories */}
      <section className="bg-cream/60 py-16 sm:py-24">
        <div className="container-x">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionHeading
              eyebrow="Causes"
              title="Every cause is organized so you can find it fast"
              lede={`${categories.length === 19 ? "Nineteen" : categories.length} categories cover the causes currently listed — search finds a specific organization in seconds.`}
            />
            <ArrowLink href="/causes/">See all {stats.causes} causes</ArrowLink>
          </div>
          <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/causes/${c.slug}/`}
                  className="group flex h-full items-start gap-4 rounded-2xl border border-line bg-white p-5 transition hover:border-amber hover:shadow-card"
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-warn-bg text-amber-deep transition group-hover:bg-amber group-hover:text-ink">
                    <CategoryIcon svg={c.icon} className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-bold text-ink">{c.name}</span>
                    <span className="mt-0.5 block text-sm text-muted">{c.shortDesc}</span>
                    <span className="mt-2 block text-xs font-semibold text-amber-deep">
                      {countByCat.get(c.slug) ?? 0} causes
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ------------------------------------------------------------ photo band */}
      <section className="relative overflow-hidden">
        <div className="relative h-[460px] sm:h-[520px]">
          <Image
            src="/brand/take-action-kids.jpg"
            alt="Joyful children smiling and giving peace signs to the camera"
            fill
            sizes="100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-navy/95 via-navy/70 to-navy/10" />
          <div className="container-x relative flex h-full items-center">
            <div className="max-w-xl text-white">
              <p className="eyebrow text-amber-2">Real families</p>
              <h2 className="display mt-3 text-4xl sm:text-5xl">Behind every category is a community like this one.</h2>
              <p className="mt-5 text-lg leading-relaxed text-white/80">
                Search &quot;clean water&quot; or browse Children &amp; Youth, and what you&apos;re actually funding is
                ordinary kids getting to just be kids — school lunches, safe housing, a well close enough to walk to.
                Nineteen categories, real families on the other end of each one.
              </p>
              <div className="mt-7 flex gap-8">
                <div>
                  <p className="display text-4xl">{stats.categories}</p>
                  <p className="text-sm text-white/70">Cause categories</p>
                </div>
                <div>
                  <p className="display text-4xl">0%</p>
                  <p className="text-sm text-white/70">Platform fee on your gift</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ countries */}
      <section className="py-16 sm:py-24">
        <div className="container-x">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionHeading
              eyebrow="Donate by country"
              title="Crypto from anywhere. Causes everywhere."
              lede={`${stats.causes} causes in ${stats.countries} countries — choose a country to see who receives the funds and what they’ve achieved.`}
            />
            <ArrowLink href="/donate-by-country/">All countries</ArrowLink>
          </div>
          <ul className="scrollbar-none -mx-4 mt-10 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-5">
            {featured.map((c) => (
              <li key={c.slug} className="w-[240px] shrink-0 snap-start sm:w-auto">
                <Link
                  href={c.guideSlug ? `/donate-by-country/${c.guideSlug}/` : `/donate-by-country/#${c.slug}`}
                  className="group block overflow-hidden rounded-2xl border border-line bg-white transition hover:shadow-lift"
                >
                  <div className="relative aspect-[4/3] bg-sand">
                    {c.image && (
                      <Image src={c.image} alt="" fill sizes="(min-width:1024px) 230px, 240px" className="object-cover transition duration-500 group-hover:scale-105" />
                    )}
                  </div>
                  <div className="p-4">
                    <p className="font-bold text-ink">{c.name}</p>
                    <p className="mt-0.5 text-sm text-muted">
                      {countByCountry.get(c.slug) ?? 0} causes · {money(c.distributed)} donated
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ------------------------------------------------------------ FAQ */}
      <section className="bg-cream/60 py-16 sm:py-24">
        <div className="container-x grid gap-10 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <SectionHeading eyebrow="FAQ" title="Common questions" />
            <div className="mt-6 flex flex-col gap-3 text-sm">
              <ArrowLink href="/faq/">See the full FAQ (28 questions)</ArrowLink>
              <ArrowLink href="/contact/">Still have a question? Contact us</ArrowLink>
            </div>
          </div>
          <div className="content">
            {homeFaq.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: homeFaq.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          }}
        />
      </section>

      {/* ------------------------------------------------------------ related orgs */}
      {orgs.length > 0 && (
        <section className="py-16 sm:py-24">
          <div className="container-x">
            <SectionHeading
              eyebrow="Beyond DonateCrypto"
              title="Organizations doing related work worldwide"
              lede="Beyond the causes listed above, these established organizations work globally across health, crisis response, and humanitarian aid — a resource if you want to explore other ways to help. These organizations are independent of DonateCrypto and are listed for information only."
            />
            <ul className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {orgs.map((o) => (
                <li key={o.name} className="card p-6">
                  <Globe2 size={22} className="text-amber-deep" />
                  <h3 className="mt-3 font-bold text-ink">{o.name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-2">{o.role}</p>
                  <p className="mt-3 border-t border-line pt-3 text-sm leading-relaxed text-muted">{o.achievement}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------ nonprofit CTA */}
      <section className="pb-16 sm:pb-24">
        <div className="container-x">
          <div className="grid overflow-hidden rounded-[1.75rem] bg-navy text-white lg:grid-cols-2">
            <div className="p-8 sm:p-12">
              <HandCoins size={30} className="text-amber-2" />
              <h2 className="display mt-5 text-3xl sm:text-4xl">Run a nonprofit or verified cause? Get listed on DonateCrypto.</h2>
              <p className="mt-4 text-lg text-white/75">
                No 501(c)(3)-only restriction — causes worldwide are welcome. 0% platform fee, no crypto experience needed
                on your end.
              </p>
              <Link href="/for-nonprofits/" className="btn btn-primary mt-8">
                Apply to be listed <ArrowRight size={18} />
              </Link>
            </div>
            <div className="relative min-h-[260px]">
              <Image src="/brand/kids-community.jpg" alt="" fill sizes="(min-width:1024px) 600px, 100vw" className="object-cover" />
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ closing */}
      <section className="border-t border-line bg-white py-16 text-center sm:py-20">
        <div className="container-x">
          <p className="eyebrow">Take action</p>
          <h2 className="display mx-auto mt-3 max-w-3xl text-balance text-4xl text-ink sm:text-5xl">
            Your next donation could change one of these stories.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-ink-2">
            {stats.causes} verified causes in {stats.countries} countries. 0% platform fee, sent straight on the blockchain.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/donate/" className="btn btn-primary px-6 py-4 text-base">
              Find a cause to support <ArrowRight size={18} />
            </Link>
            <Link href="/how-we-vet-causes/" className="btn btn-ghost px-6 py-4 text-base">
              <ShieldCheck size={18} /> How we vet causes
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
