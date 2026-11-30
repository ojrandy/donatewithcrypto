import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { ArrowRight, BadgeCheck, Building2, CheckCircle2, MapPin } from "lucide-react";
import { getCategories, getCause, getCauseSummaries, getCountries, TAGS } from "@/lib/data";
import { getDb, schema } from "@/lib/db";
import { CauseCard, CategoryIcon, GoalBar, JsonLd, Breadcrumbs } from "@/components/ui";
import { ShareBox } from "@/components/share-box";
import { longDate, money, monthYear, num, pct } from "@/lib/format";
import { site } from "@/lib/site";

export async function generateStaticParams() {
  const causes = await getCauseSummaries();
  return causes.map((c) => ({ slug: c.slug }));
}

async function resolveAlias(slug: string) {
  "use cache";
  cacheLife("days");
  cacheTag(TAGS.causes);
  const db = await getDb();
  const [row] = await db.select().from(schema.causeAliases).where(eq(schema.causeAliases.oldSlug, slug));
  return row?.slug ?? null;
}

export async function generateMetadata({ params }: PageProps<"/cause/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const [cause, countries, cats] = await Promise.all([getCause(slug), getCountries(), getCategories()]);
  if (!cause) return {};
  const country = countries.find((c) => c.slug === cause.countrySlug);
  const cat = cats.find((c) => c.slug === cause.categorySlug);
  return {
    title: `${cause.name} — Donate Crypto${country && country.slug !== "global" ? ` in ${country.name}` : ""}`,
    description: `Donate crypto to ${cause.name}${cause.partner ? `, run with ${cause.partner.name}` : ""}. ${cause.shortDesc}`.slice(0, 300),
    alternates: { canonical: `/cause/${slug}/` },
    openGraph: { title: cause.name, description: cause.shortDesc, images: country?.image ? [country.image] : undefined },
    other: { "article:section": cat?.name ?? "" },
  };
}

export default async function CausePage({ params }: PageProps<"/cause/[slug]">) {
  const { slug } = await params;
  const cause = await getCause(slug);
  if (!cause) {
    const target = await resolveAlias(slug);
    if (target) permanentRedirect(`/cause/${target}/`);
    notFound();
  }
  const [cats, countries, all] = await Promise.all([getCategories(), getCountries(), getCauseSummaries()]);
  const cat = cats.find((c) => c.slug === cause.categorySlug)!;
  const country = countries.find((c) => c.slug === cause.countrySlug)!;
  const countryCauses = all.filter((c) => c.countrySlug === cause.countrySlug).length;
  const related = all.filter((c) => c.categorySlug === cause.categorySlug && c.slug !== cause.slug).slice(0, 3);
  const goalPct = pct(cause.yearRaised, cause.yearGoal);
  const url = `${site.url}/cause/${cause.slug}/`;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: cause.name,
          url,
          description: cause.shortDesc,
          breadcrumb: {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: `${site.url}/` },
              { "@type": "ListItem", position: 2, name: "Causes", item: `${site.url}/causes/` },
              { "@type": "ListItem", position: 3, name: cat.name, item: `${site.url}/causes/${cat.slug}/` },
              { "@type": "ListItem", position: 4, name: cause.name },
            ],
          },
          about: cause.partner
            ? { "@type": "NGO", name: cause.partner.name, address: { "@type": "PostalAddress", addressCountry: cause.partner.country } }
            : undefined,
        }}
      />

      <section className="border-b border-line bg-cream/60">
        <div className="container-x py-10 sm:py-14">
          <Breadcrumbs
            items={[
              { href: "/causes/", label: "Causes" },
              { href: `/causes/${cat.slug}/`, label: cat.name },
              { href: `/cause/${cause.slug}/`, label: cause.name },
            ]}
          />
          <div className="grid gap-10 lg:grid-cols-[1fr_400px]">
            <div>
              <Link href={`/causes/${cat.slug}/`} className="eyebrow inline-flex items-center gap-1.5 hover:underline">
                <CategoryIcon svg={cat.icon} className="h-4 w-4" />
                {cat.name}
              </Link>
              <h1 className="display mt-3 text-balance text-4xl text-ink sm:text-5xl">{cause.name}</h1>
              <p className="mt-3 inline-flex items-center gap-1.5 font-semibold text-ink-2">
                <MapPin size={17} className="text-amber-deep" />
                {country.name}
              </p>
              <p className="mt-5 max-w-2xl text-pretty text-lg leading-relaxed text-ink-2">{cause.shortDesc}</p>
              <p className="mt-4 max-w-2xl text-sm text-muted">
                Donate crypto to this {cat.name.toLowerCase()} cause{country.slug !== "global" ? ` in ${country.name}` : ""}.
                We accept Bitcoin, Ethereum, USDT and six other coins, with no platform fee.
              </p>
            </div>

            {/* Stats + CTA */}
            <div className="card self-start p-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Total raised</p>
              <p className="display mt-1 text-4xl text-ink tabular">{money(cause.totalRaised)}</p>
              {cause.verifiedOn && (
                <p className="mt-1 text-sm text-muted">
                  donated since {longDate(cause.verifiedOn)}, when our team verified this cause’s organization
                </p>
              )}
              {cause.yearGoal > 0 && (
                <>
                  <GoalBar raised={cause.yearRaised} goal={cause.yearGoal} className="mt-5" />
                  <div className="mt-2 flex justify-between text-sm">
                    <span className="text-ink-2">
                      Raised this year: <strong className="text-ink tabular">{money(cause.yearRaised)}</strong>
                    </span>
                    <span className="text-muted tabular">Goal {money(cause.yearGoal)}</span>
                  </div>
                </>
              )}
              <dl className="mt-5 grid grid-cols-3 gap-2 border-t border-line pt-4 text-center">
                <div>
                  <dt className="text-xs text-muted">Donors</dt>
                  <dd className="mt-0.5 font-bold text-ink tabular">{num(cause.donors)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Goal reached</dt>
                  <dd className="mt-0.5 font-bold text-ink tabular">{goalPct}%</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Verified</dt>
                  <dd className="mt-0.5 font-bold text-ink">{monthYear(cause.verifiedOn) || "—"}</dd>
                </div>
              </dl>
              <Link href={`/donate/?cause=${cause.slug}`} className="btn btn-primary mt-6 w-full py-4 text-base">
                Support this cause <ArrowRight size={18} />
              </Link>
              <p className="mt-3 text-center text-xs text-muted">0% platform fee · tax receipt by email</p>
            </div>
          </div>
        </div>
      </section>

      <div className="container-x grid gap-12 py-14 lg:grid-cols-[1fr_400px]">
        <div className="max-w-3xl">
          <div className="content">
            {cause.story.map((s) => (
              <section key={s.heading}>
                <h2>{s.heading}</h2>
                {s.paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </section>
            ))}
            {cause.funds.length > 0 && (
              <section>
                <h2>What your gift pays for</h2>
                <ul className="!list-none !pl-0">
                  {cause.funds.map((f) => (
                    <li key={f} className="flex gap-3">
                      <CheckCircle2 size={20} className="mt-1 shrink-0 text-success" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <section className="mt-12 rounded-[1.5rem] border border-line bg-cream/60 p-6 sm:p-8" aria-labelledby="how-title">
            <h2 id="how-title" className="display text-2xl text-ink">
              How your gift reaches this cause
            </h2>
            <ul className="mt-5 space-y-3 text-[0.98rem] leading-relaxed text-ink-2">
              {[
                <>You send crypto to DonateCrypto’s verified wallet for the coin you choose. No platform fee is taken; blockchain network fees still apply.</>,
                <>Your transaction ID ties the gift to this cause. Our team checks it on the blockchain and emails your official receipt once it’s confirmed.</>,
                <>
                  We then convert the funds for this cause and send them to{" "}
                  <strong className="text-ink">{cause.partner?.name ?? "the partner organization"}</strong>, the organization
                  named here, by bank transfer to its registered bank account, within 24 hours of confirming your donation.
                </>,
                <>
                  Every cause is reviewed before it’s listed —{" "}
                  <Link href="/how-we-vet-causes/" className="link">
                    see how we vet causes
                  </Link>
                  .
                </>,
                <>DonateCrypto is a program of Global Relief Group, a US 501(c)(3) nonprofit, so gifts may be tax-deductible for US donors.</>,
              ].map((item, i) => (
                <li key={i} className="flex gap-3">
                  <span className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-navy text-[0.65rem] font-bold text-white">
                    {i + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <ShareBox url={url} title={cause.name} />
        </div>

        <aside className="space-y-6">
          {cause.partner && (
            <section className="card p-6" aria-labelledby="partner-title">
              <p id="partner-title" className="eyebrow">
                Organization
              </p>
              <p className="mt-2 flex items-start gap-2 text-lg font-bold text-ink">
                <Building2 size={20} className="mt-1 shrink-0 text-amber-deep" />
                <span>
                  {cause.partner.name}
                  {cause.partner.country && <span className="font-normal text-muted"> · {cause.partner.country}</span>}
                </span>
              </p>
              {cause.partner.registrations.length > 0 && (
                <ul className="mt-3 space-y-1 text-sm text-muted">
                  {cause.partner.registrations.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              )}
              {cause.partner.summary && <p className="mt-4 text-[0.95rem] leading-relaxed text-ink-2">{cause.partner.summary}</p>}
              {cause.partner.details.map((d) => (
                <p key={d.label} className="mt-4 text-sm leading-relaxed text-ink-2">
                  <strong className="text-ink">{d.label}:</strong> {d.text}
                </p>
              ))}
              {cause.verifiedOn && (
                <p className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-success-bg px-3 py-1.5 text-sm font-semibold text-success">
                  <BadgeCheck size={16} /> Verified by our team on {longDate(cause.verifiedOn)}
                </p>
              )}
            </section>
          )}

          {country.slug !== "global" && (
            <section className="card overflow-hidden" aria-labelledby="country-title">
              {country.image && (
                <div className="relative aspect-[16/9]">
                  <Image src={country.image} alt="" fill sizes="400px" className="object-cover" />
                </div>
              )}
              <div className="p-6">
                <h2 id="country-title" className="text-lg font-bold text-ink">
                  Giving in {country.name}
                </h2>
                {country.summary && <p className="mt-2 text-sm leading-relaxed text-ink-2">{country.summary}</p>}
                <p className="mt-3 text-sm text-muted">
                  {countryCauses} causes are listed in {country.name}. {money(country.distributed)} has been distributed to
                  causes in {country.name} since 2021.
                </p>
                {country.guideSlug && (
                  <Link href={`/donate-by-country/${country.guideSlug}/`} className="link mt-4 inline-flex items-center gap-1.5 text-sm">
                    {country.guideTitle ?? `Our guide to giving in ${country.name}`} <ArrowRight size={15} />
                  </Link>
                )}
              </div>
            </section>
          )}
        </aside>
      </div>

      {related.length > 0 && (
        <section className="border-t border-line bg-cream/50 py-14">
          <div className="container-x">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="display text-3xl text-ink">More {cat.name} causes</h2>
              <Link href={`/causes/${cat.slug}/`} className="link inline-flex items-center gap-1.5">
                See all {cat.name} causes and how we choose them <ArrowRight size={16} />
              </Link>
            </div>
            <ul className="mt-8 grid gap-4 md:grid-cols-3">
              {related.map((c) => (
                <li key={c.slug}>
                  <CauseCard cause={c} category={cat} country={countries.find((x) => x.slug === c.countrySlug)} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}
