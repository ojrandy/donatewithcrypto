// Cause detail ×280 (P-24, T-031): live's .dccp-root markup (reference _source/html/causes/*.html).
// Styles: src/styles/dc/dccp.css (ported verbatim) + dcx.css (panel). Cause, partner, country and
// totals come from the DB (D-05); the photo is the homepage pool image (content/home-top-causes.json)
// and the "Source:" line is content/cause-sources.json, both copied from live (D-15).
import "@/styles/dc/dccp.css"; // live <style id="10"> on the cause page
import type { Metadata } from "next";
import { liveMetadata } from "@/lib/seo";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getCategories, getCause, getCauseSummaries, getCountries, getSiteStats, TAGS } from "@/lib/data";
import { getCauseSource, getHomeCountryCards, getHomeTopCauses } from "@/lib/content";
import { getDb, schema } from "@/lib/db";
import { JsonLd } from "@/components/ui";
import { DcxFill, DcxNum, ShareUrl } from "@/components/cause/cause-client";
import { goalPct } from "@/components/donate/cause-fund";
import { longDate, money, monthYear } from "@/lib/format";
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

/** Live writes "the" before these country names ("in the United States"). */
const WITH_THE = new Set([
  "united-states",
  "united-kingdom",
  "netherlands",
  "philippines",
  "central-african-republic",
  "democratic-republic-of-the-congo",
]);
const inCountry = (c: { slug: string; name: string }) => (WITH_THE.has(c.slug) ? `the ${c.name}` : c.name);

/** Share of this year's goal, as live: one decimal, trailing ".0" dropped (11.97 → 12, 29.13 → 29.1). */
const reachedPct = (raised: number, goal: number) => (goal > 0 ? Math.min(100, Math.round((raised / goal) * 1000) / 10) : 0);

/** "30 Nov 2026", as live's "Live · updated" stamp. */
const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

export async function generateMetadata({ params }: PageProps<"/cause/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const [cause, countries, cats] = await Promise.all([getCause(slug), getCountries(), getCategories()]);
  if (!cause) return {};
  const country = countries.find((c) => c.slug === cause.countrySlug);
  const cat = cats.find((c) => c.slug === cause.categorySlug);
  return liveMetadata(`/cause/${slug}/`, {
    title: `${cause.name} — Donate Crypto${country && country.slug !== "global" ? ` in ${country.name}` : ""}`,
    description:
      `Donate crypto to ${cause.name}${cause.partner ? `, run with ${cause.partner.name}` : ""}. ${cause.shortDesc}`.slice(
        0,
        300,
      ),
    alternates: { canonical: `/cause/${slug}/` },
    openGraph: {
      title: cause.name,
      description: cause.shortDesc,
      images: country?.image ? [country.image] : undefined,
    },
    other: { "article:section": cat?.name ?? "" },
  });
}

export default async function CausePage({ params }: PageProps<"/cause/[slug]">) {
  const { slug } = await params;
  const cause = await getCause(slug);
  if (!cause) {
    const target = await resolveAlias(slug);
    if (target) permanentRedirect(`/cause/${target}/`);
    notFound();
  }
  const [cats, countries, all, stats, pool, source, cards] = await Promise.all([
    getCategories(),
    getCountries(),
    getCauseSummaries(),
    getSiteStats(),
    getHomeTopCauses(),
    getCauseSource(cause.slug),
    getHomeCountryCards(),
  ]);
  const cat = cats.find((c) => c.slug === cause.categorySlug)!;
  const country = countries.find((c) => c.slug === cause.countrySlug)!;
  const global = country.slug === "global";
  const where = global ? "worldwide" : inCountry(country);
  const countryCauses = all.filter((c) => c.countrySlug === cause.countrySlug).length;
  const photo = pool.find((p) => p.slug === cause.slug)?.image ?? null;
  // The guide post's language tag (pt-PT, sw…), as live; kept with the homepage country cards.
  const guideLang = cards.find((c) => c.post === country.guideSlug)?.name;
  const year = new Date(stats.updated).getUTCFullYear();
  const totals = {
    raised: cause.totalRaised,
    donors: cause.donors,
    since: "",
    year: cause.yearRaised,
    goal: cause.yearGoal,
  };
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
              {
                "@type": "ListItem",
                position: 1,
                name: "Home",
                item: `${site.url}/`,
              },
              {
                "@type": "ListItem",
                position: 2,
                name: "Causes",
                item: `${site.url}/causes/`,
              },
              {
                "@type": "ListItem",
                position: 3,
                name: cat.name,
                item: `${site.url}/causes/${cat.slug}/`,
              },
              { "@type": "ListItem", position: 4, name: cause.name },
            ],
          },
          about: cause.partner
            ? {
                "@type": "NGO",
                name: cause.partner.name,
                address: {
                  "@type": "PostalAddress",
                  addressCountry: cause.partner.country,
                },
              }
            : undefined,
        }}
      />
      {/* Live: article > .entry-content > .dccp-root. Astra's `.entry-content p {margin-bottom:1.6em}`
          outranks the single-class dccp-* margins there, so the wrapper is part of the look (D-09). */}
      <article className="page ast-article-single">
        <div className="entry-content clear">
          <div className="dccp-root">
            <div className="dccp-wrap">
              <Link className="dccp-back" href="/donate/">
                ← All causes
              </Link>{" "}
              {/* live has whitespace here; the eyebrow is inline-block, so it sits one space to the right */}
              <div className="dccp-eyebrow">
                <Link href={`/causes/${cat.slug}/`} style={{ color: "inherit", textDecoration: "none" }}>
                  {cat.name}
                </Link>
              </div>
              <h1>{cause.name}</h1>
              <div className="dccp-loc">{country.name}</div>
              {photo && (
                // Same file as the homepage card; live serves the 768px WordPress size here.
                // eslint-disable-next-line @next/next/no-img-element
                <img className="dcx-photo" src={photo} alt={cause.name} loading="lazy" />
              )}
              <p className="dccp-intent">
                Donate crypto to this {cat.name.toLowerCase()} cause {global ? "working" : "in"} {where}. We accept
                Bitcoin, Ethereum, USDT and six other coins, with no platform fee.
              </p>
              <p className="dccp-desc">{cause.shortDesc}</p>
              {source && <p className="dccp-source">{source}</p>}
              <div className="dcx dcx-panel" data-dc-slug={cause.slug}>
                <div className="dcx-panel-top">
                  <span className="dcx-panel-label">Total raised</span>
                  <span className="dcx-live">Live · updated {shortDate(stats.updated)}</span>
                </div>
                <div className="dcx-total">
                  <DcxNum className="dcx-amt" value={cause.totalRaised} money />
                  {cause.verifiedOn && (
                    <span className="dcx-since">
                      donated since {longDate(cause.verifiedOn)}, when our team verified this cause’s organization
                    </span>
                  )}
                </div>
                <div
                  className="dcx-track"
                  role="img"
                  aria-label={`${money(cause.yearRaised)} of the goal for ${year} (${money(cause.yearGoal)})`}
                >
                  <DcxFill pct={goalPct(totals)} />
                </div>
                <div className="dcx-yr">
                  <span>
                    Raised in {year}: <DcxNum value={cause.yearRaised} money />
                  </span>
                  <span>
                    Goal for {year}: <b>{money(cause.yearGoal)}</b>
                  </span>
                </div>
                <div className="dcx-stats">
                  <div>
                    <span>Donors</span>
                    <DcxNum value={cause.donors} />
                  </div>
                  <div>
                    <span>Goal for {year} reached</span>
                    <b>{reachedPct(cause.yearRaised, cause.yearGoal)}%</b>
                  </div>
                  <div>
                    <span>Organization verified</span>
                    <b>{monthYear(cause.verifiedOn) || "—"}</b>
                  </div>
                </div>
                <div className="dccp-actions">
                  <Link className="dccp-cta" href={`/donate/?cause=${cause.slug}`}>
                    Support this cause →
                  </Link>
                  {/* Live: "Log in to save this cause for later" (donor accounts are phase 2, D-03; D-15). */}
                  <Link className="dccp-save-login" href="/track/">
                    Already donated? Track your donation →
                  </Link>
                </div>
              </div>
              <section className="dccp-story">
                {cause.story.map((s) => (
                  <StorySection key={s.heading} heading={s.heading} paragraphs={s.paragraphs} />
                ))}
                {cause.funds.length > 0 && (
                  <>
                    <h2>What your gift pays for</h2>
                    <ul className="dccp-funds">
                      {cause.funds.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                  </>
                )}
              </section>
              {cause.partner && (
                <section className="dccp-partner" aria-labelledby="dccpPartnerTitle">
                  <p className="dccp-partner-eyebrow" id="dccpPartnerTitle">
                    Organization
                  </p>
                  <p className="dccp-partner-name">
                    {cause.partner.name} {cause.partner.country && <span>· {cause.partner.country}</span>}
                  </p>
                  {cause.partner.registrations.map((r) => (
                    <p key={r} className="dccp-partner-reg">
                      {r}
                    </p>
                  ))}
                  {cause.partner.summary && <p className="dccp-partner-how">{cause.partner.summary}</p>}
                  {cause.partner.details.map((d) => (
                    <p key={d.label} className="dccp-partner-track">
                      <strong>{d.label}:</strong> {d.text}
                    </p>
                  ))}
                  {cause.verifiedOn && (
                    <p className="dccp-partner-foot">
                      <span className="dccp-partner-verified">
                        ✓ Verified by our team on {longDate(cause.verifiedOn)}
                      </span>
                    </p>
                  )}
                </section>
              )}
              <section className="dccp-country" aria-labelledby="dccpCountryTitle">
                <h2 id="dccpCountryTitle">{global ? "Giving beyond borders" : `Giving in ${where}`}</h2>
                {country.summary && <p className="dccp-country-sum">{country.summary}</p>}
                <p className="dccp-country-sub">
                  {!global &&
                    `${countryCauses === 1 ? `This is currently the only cause we list in ${where}.` : `${countryCauses} causes are listed in ${where}, each with its own verified organization.`} ${money(country.distributed)} has been distributed to causes in ${where} since 2021.`}
                </p>
                {!global && country.guideSlug && (
                  <Link className="dccp-guide" href={`/donate-by-country/${country.guideSlug}/`}>
                    {country.image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        loading="lazy"
                        decoding="async"
                        width={300}
                        height={225}
                        src={country.image}
                        className="attachment-medium size-medium"
                        alt=""
                      />
                    )}
                    <span className="dccp-guide-text">
                      <span className="dccp-guide-label">
                        Our guide to giving in {where}
                        {countryCauses > 1 && ` · all ${countryCauses} causes`}
                      </span>
                      <span className="dccp-guide-title" lang={guideLang?.lang ?? "en"} dir={guideLang?.dir ?? "ltr"}>
                        {country.guideTitle}
                      </span>
                      <span className="dccp-guide-go">Read the guide and compare causes →</span>
                    </span>
                  </Link>
                )}
              </section>
              <p className="dccp-hub-link" style={{ margin: "18px 0 0", fontSize: "14.5px" }}>
                <Link
                  href={`/causes/${cat.slug}/`}
                  style={{
                    color: "var(--dc-link)",
                    fontWeight: 700,
                    textDecoration: "none",
                  }}
                >
                  See all {cat.name} causes and how we choose them →
                </Link>
              </p>
              <section className="dccp-how" aria-labelledby="dccpHowTitle">
                <h2 id="dccpHowTitle">How your gift reaches this cause</h2>
                <ul>
                  <li>
                    You send crypto to DonatewithCrypto’s verified wallet for the coin you choose. No platform fee is taken;
                    blockchain network fees still apply.
                  </li>
                  <li>
                    Your transaction ID ties the gift to this cause. Our team checks it on the blockchain and emails
                    your official receipt once it’s confirmed.
                  </li>
                  {cause.partner && (
                    <li>
                      We then convert the funds for this cause and send them to <strong>{cause.partner.name}</strong>,
                      the organization named above, by bank transfer to its registered bank account, within 24 hours of
                      confirming your donation.
                    </li>
                  )}
                  <li>
                    Every cause is reviewed before it’s listed —{" "}
                    <Link href="/how-we-vet-causes/">see how we vet causes</Link>.
                  </li>
                  <li>
                    DonatewithCrypto is a program of Global Relief Group, a US 501(c)(3) nonprofit, so gifts may be
                    tax-deductible for US donors.
                  </li>
                </ul>
              </section>
              <div className="dccp-share">
                <label htmlFor="dccpShareUrl">Share this cause</label>
                <ShareUrl url={url} />
              </div>
            </div>
          </div>
        </div>
      </article>
    </>
  );
}

function StorySection({ heading, paragraphs }: { heading: string; paragraphs: string[] }) {
  return (
    <>
      <h2>{heading}</h2>
      {paragraphs.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
    </>
  );
}
