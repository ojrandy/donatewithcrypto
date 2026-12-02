// Impact & Annual Report (P-27, T-033): live's .dci-root page (reference _source/html/impact.html).
// Styles: src/styles/dc/dci.css (live's inline <style>, ported verbatim). Every figure is computed from
// the DB and the yearly history (content/impact.json + donations confirmed since its snapshot, D-05).
import "@/styles/dc/dci.css";
import type { Metadata } from "next";
import { liveMetadata } from "@/lib/seo";
import Link from "next/link";
import {
  getCategories,
  getCauseSummaries,
  getConfirmedByYearSince,
  getCountries,
  getSiteStats,
} from "@/lib/data";
import { getImpactHistory, getPage } from "@/lib/content";
import { DciSearch } from "@/components/dci/dci-search";
import { DcxNum } from "@/components/cause/cause-client";
import { JsonLd } from "@/components/ui";
import { longDate, money, monthYear, num } from "@/lib/format";
import { site } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage("page", "impact");
  return liveMetadata("/impact/", {
    title: page?.seo.title ?? "Impact & Annual Report",
    description: page?.seo.description,
    alternates: { canonical: "/impact/" },
  });
}

// Live's bar widths: years, categories and each cause's "this year vs goal" bar keep one decimal; top cards
// round to whole %.
const pctRound = (v: number, max: number) => (max > 0 ? Math.round((v / max) * 100) : 0);
const pct1 = (v: number, max: number) => (max > 0 ? Math.round((v / max) * 1000) / 10 : 0);

function BarRow({ label, width, value }: { label: string; width: number; value: number }) {
  return (
    <div className="dci-bar-row">
      <div className="dci-bar-label">{label}</div>
      <div className="dci-bar-track">
        <div className="dci-bar-fill" style={{ width: `${width}%` }} />
      </div>
      <div className="dci-bar-val">{money(value)}</div>
    </div>
  );
}

export default async function ImpactPage() {
  const [stats, causes, cats, countries, history] = await Promise.all([
    getSiteStats(),
    getCauseSummaries(),
    getCategories(),
    getCountries(),
    getImpactHistory(),
  ]);
  const extra = await getConfirmedByYearSince(history.snapshotDate);
  const years = history.years.map((y) => ({ ...y, amount: y.amount + (extra[y.year] ?? 0) }));
  for (const [y, v] of Object.entries(extra)) if (!years.some((r) => r.year === Number(y))) years.push({ year: Number(y), amount: v });
  years.sort((a, b) => a.year - b.year);
  const currentYear = years.at(-1)?.year;
  const last2 = years.slice(-3, -1);
  const growth = last2.length === 2 && last2[0].amount > 0 ? ((last2[1].amount - last2[0].amount) / last2[0].amount) * 100 : null;
  const maxYear = Math.max(...years.map((y) => y.amount), 0);

  const catRows = cats
    .map((c) => {
      const list = causes.filter((x) => x.categorySlug === c.slug);
      return { ...c, count: list.length, donors: list.reduce((s, x) => s + x.donors, 0), total: list.reduce((s, x) => s + x.totalRaised, 0) };
    })
    .sort((a, b) => b.total - a.total);
  const maxCat = catRows[0]?.total ?? 0;
  const catName = new Map(cats.map((c) => [c.slug, c.name]));
  const countryName = new Map(countries.map((c) => [c.slug, c.name]));
  const top = [...causes].sort((a, b) => b.totalRaised - a.totalRaised).slice(0, 6);
  const countryRows = countries
    .map((c) => {
      const list = causes.filter((x) => x.countrySlug === c.slug).sort((a, b) => b.totalRaised - a.totalRaised);
      return { ...c, list, total: list.reduce((s, x) => s + x.totalRaised, 0), donors: list.reduce((s, x) => s + x.donors, 0) };
    })
    .filter((c) => c.list.length)
    .sort((a, b) => b.total - a.total);
  const realCountries = countryRows.filter((c) => c.slug !== "global").length;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Report",
          name: "DonatewithCrypto Impact & Annual Report",
          url: `${site.url}/impact/`,
          publisher: { "@id": `${site.url}/#organization` },
          dateModified: stats.updated,
        }}
      />
      <article className="page ast-article-single">
        <div className="entry-content clear" data-ast-blocks-layout="true">
          <div className="dci-root">
            <div className="dci-wrap">
              <div className="dci-eyebrow">Impact &amp; Annual Report</div>
              <h1>Where your crypto donations went</h1>
              <p className="dci-lede">
                Every dollar donated through DonatewithCrypto since crypto fundraising began in {stats.sinceYear}, by year, by cause
                category, by country and by cause. The figures update as donations are confirmed, and match the totals shown on
                each cause page.
              </p>
              <p className="dci-period">
                <span className="dci-live">Updated {longDate(stats.updated)}</span>
                <span>Covers January {stats.sinceYear} to today</span>
              </p>
              <div className="dci-stats">
                <div className="dci-stat">
                  <DcxNum as="div" className="dci-stat-num" value={stats.totalDonated} money />
                  <div className="dci-stat-label">Donated since {stats.sinceYear}</div>
                </div>
                <div className="dci-stat">
                  <DcxNum as="div" className="dci-stat-num" value={stats.donors} />
                  <div className="dci-stat-label">Donors</div>
                </div>
                <div className="dci-stat">
                  <div className="dci-stat-num">{num(stats.grants)}+</div>
                  <div className="dci-stat-label">Grants to organizations</div>
                </div>
                <div className="dci-stat">
                  <div className="dci-stat-num">{realCountries}</div>
                  <div className="dci-stat-label">Countries, plus global causes</div>
                </div>
              </div>

              <div className="dci-section dci-box">
                <h2>Where every dollar goes</h2>
                <div className="dci-eff" style={{ marginTop: 10 }}>
                  <div className="dci-eff-num">{stats.feePercent}%</div>
                  <div className="dci-eff-text">
                    DonatewithCrypto takes no platform fee. The only cost is the blockchain network fee charged when crypto is sent,
                    which we don&apos;t control and don&apos;t profit from.
                  </div>
                </div>
                <div className="dci-steps">
                  {[
                    ["You send crypto", " to our verified wallet for the coin you choose and tell us your transaction ID."],
                    ["We confirm it on the blockchain", " and email your official receipt."],
                    [
                      "Within 24 hours of confirmation",
                      ", the donation is converted and sent to the registered bank account of the organization handling your cause.",
                    ],
                    ["Your gift is added", " to the cause's total on its page and on this report."],
                  ].map(([b, rest], i) => (
                    <div className="dci-step" key={b}>
                      <span>{i + 1}</span>
                      <div>
                        <strong>{b}</strong>
                        {rest}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="dci-section">
                <h2>Most-supported causes</h2>
                <p className="dci-sub">The six causes that have received the most, out of {causes.length} causes funded.</p>
                <div className="dci-top">
                  {top.map((c) => (
                    <Link key={c.slug} className="dci-card" href={`/cause/${c.slug}/`} prefetch={false}>
                      <span className="dci-card-where">
                        {countryName.get(c.countrySlug)} · {catName.get(c.categorySlug)}
                      </span>
                      <h3>{c.name}</h3>
                      <div className="dci-card-amt">{money(c.totalRaised)}</div>
                      <div className="dci-mini">
                        <i style={{ width: `${pctRound(c.totalRaised, top[0].totalRaised)}%` }} />
                      </div>
                      <div className="dci-card-meta">
                        <span>{num(c.donors)}</span> donors · since {monthYear(c.verifiedOn)}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>

              <div className="dci-section">
                <h2>
                  By year{" "}
                  {growth !== null && last2.length === 2 && (
                    <span className="dci-trend">
                      {growth >= 0 ? "+" : ""}
                      {growth.toFixed(1)}% ({last2[0].year} → {last2[1].year})
                    </span>
                  )}
                </h2>
                <p className="dci-sub">{currentYear} shows donations so far this year, not a full year.</p>
                <div className="dci-bars">
                  {years.map((y) => (
                    <BarRow
                      key={y.year}
                      label={y.year === currentYear ? `${y.year} (so far)` : String(y.year)}
                      width={pct1(y.amount, maxYear)}
                      value={y.amount}
                    />
                  ))}
                </div>
              </div>

              <div className="dci-section">
                <h2>By cause category</h2>
                <p className="dci-sub">All {catRows.length} categories, ranked by the total donated.</p>
                <div className="dci-bars dci-bars-wide" style={{ marginBottom: 26 }}>
                  {catRows.map((c) => (
                    <BarRow key={c.slug} label={c.name} width={pct1(c.total, maxCat)} value={c.total} />
                  ))}
                </div>
                <table className="dci-table">
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th>Causes</th>
                      <th className="dci-hide-sm">Donors</th>
                      <th>Total donated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {catRows.map((c) => (
                      <tr key={c.slug}>
                        <td>{c.name}</td>
                        <td>{c.count}</td>
                        <td className="dci-hide-sm">{num(c.donors)}</td>
                        <td>{money(c.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="dci-section">
                <h2>By country and cause</h2>
                <p className="dci-sub">
                  Every country we give in, ranked by the total donated. Open a country to see each of its causes, what it has
                  raised since it was listed, and its number of donors.
                </p>
                <DciSearch />
                <div className="dci-countries" id="dciCountries">
                  {countryRows.map((c) => (
                    <details
                      key={c.slug}
                      className="dci-country"
                      data-search={[c.name, ...c.list.map((x) => x.name)].join(" ").toLowerCase()}
                    >
                      <summary>
                        <span className="dci-c-name">
                          {c.slug === "global" ? "Global causes" : c.name}
                          <span className="dci-c-sub">
                            {c.list.length} {c.list.length === 1 ? "cause" : "causes"} · <span>{num(c.donors)}</span> donors
                          </span>
                        </span>
                        <span className="dci-c-total">{money(c.total)}</span>
                      </summary>
                      <ul className="dci-causes">
                        {c.list.map((x) => (
                          <li key={x.slug} className="dci-cause">
                            <Link href={`/cause/${x.slug}/`} prefetch={false}>
                              {x.name}
                            </Link>{" "}
                            <span className="dci-cause-amt">{money(x.totalRaised)}</span>{" "}
                            <span className="dci-cause-meta">
                              {catName.get(x.categorySlug)} · <span>{num(x.donors)}</span> donors · since {monthYear(x.verifiedOn)} ·
                              raised in {currentYear}: <span>{money(x.yearRaised)}</span> of a <span>{money(x.yearGoal)}</span>{" "}
                              goal for {currentYear}
                            </span>{" "}
                            <span className="dci-mini">
                              {/* live serves floor(round1) here, then its script sets the one-decimal value; we render what visitors see */}
                              <i style={{ width: `${Math.min(100, pct1(x.yearRaised, x.yearGoal))}%` }} />
                            </span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ))}
                </div>
                <p className="dci-empty" id="dciEmpty">
                  No country or cause matches that search.
                </p>
              </div>

              <div className="dci-section">
                <h2>Looking ahead</h2>
                <p className="dci-sub">Where DonatewithCrypto and Global Relief Group are putting effort next.</p>
                <div className="dci-ahead">
                  <div className="dci-box">
                    <h3>More causes vetted</h3>
                    <p>
                      We keep reviewing and onboarding new nonprofits through the{" "}
                      <Link href="/for-nonprofits/">For Nonprofits</Link> application, with a focus on countries that have few
                      causes listed today.
                    </p>
                  </div>
                  <div className="dci-box">
                    <h3>Wider currency support</h3>
                    <p>
                      We&apos;re evaluating more cryptocurrencies beyond the {stats.coins} we accept now, based on what donors and
                      causes ask for.
                    </p>
                  </div>
                </div>
              </div>

              <div className="dci-links">
                {history.report && <a href={history.report}>Download the full report (PDF)</a>}
                <Link href="/donate/">Browse causes</Link>
                <Link href="/donate-by-country/">Donate by country</Link>
                <Link href="/how-we-vet-causes/">How we vet causes</Link>
                <Link href="/about/">About DonatewithCrypto</Link>
              </div>
            </div>
          </div>
        </div>
      </article>
    </>
  );
}
