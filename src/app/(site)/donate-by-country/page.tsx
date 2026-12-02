// Donate by country (P-25, T-032): live's .dbc page (reference _source/html/donate-by-country.html).
// Styles: src/styles/dc/dbc.css (live's inline <style>, ported verbatim). One card per country with
// causes (Global excluded), alphabetical; causes in each card by the curated homepage order (D-16).
// Numbers come from the DB (D-05).
import "@/styles/dc/dbc.css";
import type { Metadata } from "next";
import { liveMetadata } from "@/lib/seo";
import Link from "next/link";
import { getCountries, getDonateData, getSiteStats } from "@/lib/data";
import { getCountryMeta } from "@/lib/content";
import { DbcFilter } from "@/components/dbc/dbc-filter";
import { JsonLd } from "@/components/ui";
import { money, num } from "@/lib/format";
import { site } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  return liveMetadata("/donate-by-country/", {
    title: "Donate Crypto by Country: 79 Countries",
    description:
      "Choose a country and donate Bitcoin, ETH or USDT to vetted local causes. See the partners who receive the funds, what they have achieved, and give with no platform fee.",
    alternates: { canonical: "/donate-by-country/" },
  });
}

/** Live's partner line: "(Reg. No. 38-3288402, founded 1995, Dearborn)" from the stored registrations. */
function partnerFacts(registrations: string[]) {
  const parts: string[] = [];
  for (const r of registrations) {
    const no = r.match(/ · No\. (.+)$/);
    const founded = r.match(/^Founded (\d{4})(?: · Headquarters: (.+))?$/);
    const hq = r.match(/^Headquarters: (.+)$/);
    if (no) parts.push(`Reg. No. ${no[1]}`);
    else if (founded) parts.push(`founded ${founded[1]}`, ...(founded[2] ? [founded[2]] : []));
    else if (hq) parts.push(hq[1]);
  }
  return parts.length ? `(${parts.join(", ")})` : null;
}

export default async function CountriesPage() {
  const [countries, donate, stats, meta] = await Promise.all([getCountries(), getDonateData(), getSiteStats(), getCountryMeta()]);
  const catName = new Map(donate.categories.map((c) => [c.slug, c.name]));
  // Live orders each card's causes by the curated homepage category order, then the curated cause
  // order. donate.categories is in category order and donate.causes in cause order; sort is stable.
  const catRank = new Map(donate.categories.map((c, i) => [c.slug, i]));
  const ordered = [...donate.causes].sort((a, b) => (catRank.get(a.cat) ?? 99) - (catRank.get(b.cat) ?? 99));
  const cards = countries
    .filter((c) => c.slug !== "global")
    .map((c) => ({ country: c, causes: ordered.filter((x) => x.country === c.slug) }))
    .filter((c) => c.causes.length > 0)
    .sort((a, b) => a.country.name.localeCompare(b.country.name));
  const causeCount = cards.reduce((n, c) => n + c.causes.length, 0);
  const regions = [...new Set(cards.map((c) => c.country.region))].filter(Boolean).sort();

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: "Donate crypto by country",
          numberOfItems: cards.length,
          itemListElement: cards.map(({ country: c }, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: c.name,
            url: c.guideSlug ? `${site.url}/donate-by-country/${c.guideSlug}/` : `${site.url}/donate-by-country/#${c.slug}`,
          })),
        }}
      />
      <article className="page ast-article-single">
        <div className="entry-content clear">
          <div className="dbc">
            <div className="dbc-wrap">
              <section className="dbc-hero">
                <p className="dbc-eyebrow">Donate by country</p>
                <h1>Donate crypto to causes in {cards.length} countries</h1>
                <p className="dbc-lede">
                  Choose a country to see the causes we support there, the vetted local partners who receive the funds,
                  and how to give in Bitcoin, Ethereum, USDT or {stats.coins - 3} other cryptocurrencies. No platform fee,
                  and every gift is traceable on-chain.
                </p>
                <div className="dbc-stats">
                  <div className="dbc-stat">
                    <b>{cards.length}</b>
                    <span>countries</span>
                  </div>
                  <div className="dbc-stat">
                    <b>{causeCount}</b>
                    <span>vetted causes</span>
                  </div>
                  <div className="dbc-stat">
                    <b>{money(stats.totalDonated)}</b>
                    <span>donated since {stats.sinceYear}</span>
                  </div>
                  <div className="dbc-stat">
                    <b>{stats.coins}</b>
                    <span>cryptocurrencies accepted</span>
                  </div>
                </div>
              </section>
              <DbcFilter regions={regions} total={cards.length}>
                <ul className="dbc-grid" id="dbcGrid">
                  {cards.map(({ country: c, causes }) => {
                    const local = meta[c.slug];
                    // live: the country's categories, most causes first (ties keep card order)
                    const catList = causes.map((x) => catName.get(x.cat) ?? "").filter(Boolean);
                    const cats = [...new Set(catList)].sort(
                      (a, b) => catList.filter((x) => x === b).length - catList.filter((x) => x === a).length,
                    );
                    // live: name, local name (or the name again when there is none), causes, categories
                    const search = [c.name, local?.localName ?? c.name, ...causes.map((x) => x.name), ...cats]
                      .filter(Boolean)
                      .join(" ")
                      // live lowercases with PHP strtolower: ASCII letters only (local names keep their case)
                      .replace(/[A-Z]/g, (ch) => ch.toLowerCase());
                    return (
                      <li key={c.slug} className="dbc-card" id={c.slug} data-region={c.region} data-search={search}>
                        <div className="dbc-top">
                          <h2>
                            {c.name}
                            {local?.localName && (
                              <span className="dbc-local" lang={local.localLang ?? undefined} dir={local.localDir ?? undefined}>
                                {local.localName}
                              </span>
                            )}
                          </h2>
                          <span className="dbc-region">{c.region}</span>
                        </div>
                        <div className="dbc-nums">
                          <div>
                            <b>{causes.length}</b>
                            {causes.length === 1 ? "cause" : "causes"}
                          </div>
                          <div>
                            <b>{money(c.distributed)}</b>donated
                          </div>
                        </div>
                        <p className="dbc-cats">{cats.slice(0, 3).join(" · ")}</p>
                        <ul className="dbc-causes">
                          {causes.map((x) => {
                            const p = x.partnerInfo;
                            const facts = p ? partnerFacts(p.registrations) : null;
                            return (
                              <li key={x.slug}>
                                <details className="dbc-cause">
                                  <summary>
                                    <span className="dbc-cause-name">{x.name}</span>
                                    <span className="dbc-cause-cat">{catName.get(x.cat)}</span>
                                  </summary>
                                  <div className="dbc-cause-body">
                                    <p>{x.desc}</p>
                                    {p && (
                                      <p className="dbc-cause-partner">
                                        <b>Funds handled by:</b> {p.name}
                                        {facts && <> <span>{facts}</span></>}
                                      </p>
                                    )}
                                    {p?.track && (
                                      <p className="dbc-cause-track">
                                        <b>Track record:</b> {p.track}
                                      </p>
                                    )}
                                    {p?.verified && <p className="dbc-cause-verified">✓ Verified by our team on {p.verified}</p>}
                                    <p className="dbc-cause-raised">
                                      <b>{money(x.totals.raised)}</b> raised
                                      {p?.verified ? ` since ${p.verified.replace(/^\d+ /, "")}` : ""} · {num(x.totals.donors)} donors
                                    </p>
                                    <p className="dbc-cause-links">
                                      <Link href={`/donate/?cause=${x.slug}`} prefetch={false}>
                                        Donate to this cause
                                      </Link>
                                      <Link href={`/cause/${x.slug}/`} prefetch={false}>
                                        Cause details
                                      </Link>
                                    </p>
                                  </div>
                                </details>
                              </li>
                            );
                          })}
                        </ul>
                        {c.guideSlug && (
                          <Link className="dbc-btn dbc-story" href={`/donate-by-country/${c.guideSlug}/`} prefetch={false}>
                            Read about {c.name} →
                          </Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </DbcFilter>
            </div>
          </div>
        </div>
      </article>
    </>
  );
}
