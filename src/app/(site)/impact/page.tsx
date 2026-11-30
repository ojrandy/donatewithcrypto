import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Download, FileText } from "lucide-react";
import {
  getCategories, getCauseSummaries, getConfirmedByYearSince, getCountries, getSiteStats,
} from "@/lib/data";
import { getImpactHistory, getPage } from "@/lib/content";
import { CategoryIcon, JsonLd, PageHero } from "@/components/ui";
import { longDate, money, monthYear, num } from "@/lib/format";
import { site } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage("page", "impact");
  return {
    title: page?.seo.title ?? "Impact & Annual Report",
    description: page?.seo.description,
    alternates: { canonical: "/impact/" },
  };
}

function Bars({ rows }: { rows: { label: React.ReactNode; value: number; key: string }[] }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(110px,180px)_1fr_auto] items-center gap-3 text-sm sm:gap-4">
          <span className="truncate font-medium text-ink-2">{r.label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-sand">
            <span
              className="block h-full rounded-full bg-gradient-to-r from-amber-deep to-amber"
              style={{ width: `${Math.max(1.5, (r.value / max) * 100)}%` }}
            />
          </span>
          <span className="font-bold text-ink tabular">{money(r.value)}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function ImpactPage() {
  const [page, stats, causes, cats, countries, history] = await Promise.all([
    getPage("page", "impact"),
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

  const catTotals = cats
    .map((c) => ({ ...c, total: causes.filter((x) => x.categorySlug === c.slug).reduce((s, x) => s + x.totalRaised, 0) }))
    .sort((a, b) => b.total - a.total);
  const catBySlug = new Map(cats.map((c) => [c.slug, c]));
  const top = [...causes].sort((a, b) => b.totalRaised - a.totalRaised).slice(0, 6);
  const countryRows = countries
    .map((c) => {
      const list = causes.filter((x) => x.countrySlug === c.slug).sort((a, b) => b.totalRaised - a.totalRaised);
      return { ...c, list, total: list.reduce((s, x) => s + x.totalRaised, 0), donors: list.reduce((s, x) => s + x.donors, 0) };
    })
    .filter((c) => c.list.length)
    .sort((a, b) => b.total - a.total);
  const countryName = new Map(countries.map((c) => [c.slug, c.name]));

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Report",
          name: "DonateCrypto Impact & Annual Report",
          url: `${site.url}/impact/`,
          publisher: { "@id": `${site.url}/#organization` },
          dateModified: stats.updated,
        }}
      />
      <PageHero
        eyebrow="Impact & Annual Report"
        title={page?.hero.title ?? "Where your crypto donations went"}
        lede={page?.hero.lede}
        crumbs={[{ href: "/impact/", label: "Impact" }]}
      >
        <p className="mt-4 text-sm text-muted">
          Updated {longDate(stats.updated)} · Covers January {stats.sinceYear} to today
        </p>
        <dl className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            [money(stats.totalDonated), `Donated since ${stats.sinceYear}`],
            [num(stats.donors), "Donors"],
            [`${num(stats.grants)}+`, "Grants to organizations"],
            [String(stats.countries), "Countries, plus global causes"],
          ].map(([n, l]) => (
            <div key={l} className="rounded-2xl border border-line bg-white p-5">
              <dd className="display text-3xl text-ink">{n}</dd>
              <dt className="mt-1 text-sm text-muted">{l}</dt>
            </div>
          ))}
        </dl>
      </PageHero>

      <div className="container-x space-y-16 py-14 sm:py-20">
        {/* Where every dollar goes */}
        <section id="where-every-dollar-goes" className="grid gap-8 lg:grid-cols-[320px_1fr]">
          <div className="rounded-[1.5rem] bg-navy p-8 text-white">
            <p className="display text-7xl text-amber-2">0%</p>
            <h2 className="display mt-3 text-2xl">Where every dollar goes</h2>
            <p className="mt-3 text-white/75">
              DonateCrypto takes no platform fee. The only cost is the blockchain network fee charged when crypto is sent,
              which we don&apos;t control and don&apos;t profit from.
            </p>
          </div>
          <ol className="grid gap-4 sm:grid-cols-2">
            {[
              ["You send crypto", "to our verified wallet for the coin you choose and tell us your transaction ID."],
              ["We confirm it on the blockchain", "and email your official receipt."],
              ["Within 24 hours of confirmation,", "the donation is converted and sent to the registered bank account of the organization handling your cause."],
              ["Your gift is added", "to the cause's total on its page and on this report."],
            ].map(([b, t], i) => (
              <li key={b} className="card p-6">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-amber font-bold text-ink">{i + 1}</span>
                <p className="mt-4 leading-relaxed text-ink-2">
                  <strong className="text-ink">{b}</strong> {t}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* Top causes */}
        <section id="most-supported-causes">
          <h2 className="display text-3xl text-ink sm:text-4xl">Most-supported causes</h2>
          <p className="mt-2 text-ink-2">The six causes that have received the most, out of {stats.causes} causes funded.</p>
          <ol className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {top.map((c, i) => (
              <li key={c.slug}>
                <Link href={`/cause/${c.slug}/`} className="card group block h-full p-6 transition hover:shadow-lift">
                  <div className="flex items-center justify-between text-xs font-semibold text-muted">
                    <span className="text-amber-deep">#{i + 1}</span>
                    <span>
                      {countryName.get(c.countrySlug)} · {catBySlug.get(c.categorySlug)?.name}
                    </span>
                  </div>
                  <h3 className="mt-3 text-lg font-bold text-ink group-hover:text-amber-deep">{c.name}</h3>
                  <p className="display mt-3 text-3xl text-ink">{money(c.totalRaised)}</p>
                  <p className="mt-1 text-sm text-muted">{num(c.donors)} donors</p>
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <div className="grid gap-12 lg:grid-cols-2">
          {/* By year */}
          <section id="by-year" className="card p-6 sm:p-8">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="display text-2xl text-ink">By year</h2>
              {growth !== null && (
                <span className="rounded-full bg-success-bg px-3 py-1 text-sm font-bold text-success">
                  +{growth.toFixed(1)}% ({last2[0].year} → {last2[1].year})
                </span>
              )}
            </div>
            <p className="mb-6 mt-2 text-sm text-muted">{currentYear} shows donations so far this year, not a full year.</p>
            <Bars rows={years.map((y) => ({ key: String(y.year), label: y.year === currentYear ? `${y.year} (so far)` : y.year, value: y.amount }))} />
          </section>

          {/* By category */}
          <section id="by-cause-category" className="card p-6 sm:p-8">
            <h2 className="display text-2xl text-ink">By cause category</h2>
            <p className="mb-6 mt-2 text-sm text-muted">All {cats.length} categories, ranked by the total donated.</p>
            <Bars
              rows={catTotals.map((c) => ({
                key: c.slug,
                value: c.total,
                label: (
                  <Link href={`/causes/${c.slug}/`} className="inline-flex items-center gap-1.5 hover:text-amber-deep">
                    <CategoryIcon svg={c.icon} className="h-4 w-4 shrink-0 text-amber-deep" />
                    <span className="truncate">{c.name}</span>
                  </Link>
                ),
              }))}
            />
          </section>
        </div>

        {/* By country */}
        <section id="by-country-and-cause">
          <h2 className="display text-3xl text-ink sm:text-4xl">By country and cause</h2>
          <p className="mt-2 text-ink-2">
            Every country we give in, ranked by the total donated. Open a country to see each of its causes, what it has
            raised since it was listed, and its number of donors.
          </p>
          <ul className="mt-8 grid gap-3 lg:grid-cols-2">
            {countryRows.map((c) => (
              <li key={c.slug}>
                <details className="group rounded-2xl border border-line bg-white">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-4 [&::-webkit-details-marker]:hidden">
                    <span>
                      <span className="font-bold text-ink">{c.name}</span>
                      <span className="block text-sm text-muted">
                        {c.list.length} causes · {num(c.donors)} donors
                      </span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="font-bold text-ink tabular">{money(c.total)}</span>
                      <span className="text-xl text-amber-deep transition group-open:rotate-45">+</span>
                    </span>
                  </summary>
                  <ul className="divide-y divide-line border-t border-line">
                    {c.list.map((x) => (
                      <li key={x.slug} className="p-4 text-sm">
                        <div className="flex justify-between gap-3">
                          <Link href={`/cause/${x.slug}/`} className="link">
                            {x.name}
                          </Link>
                          <span className="font-bold text-ink tabular">{money(x.totalRaised)}</span>
                        </div>
                        <p className="mt-1 text-muted">
                          {catBySlug.get(x.categorySlug)?.name} · {num(x.donors)} donors
                          {x.yearGoal > 0 && ` · raised in ${currentYear}: ${money(x.yearRaised)} of a ${money(x.yearGoal)} goal`}
                        </p>
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            ))}
          </ul>
        </section>

        {/* Looking ahead */}
        <section id="looking-ahead" className="rounded-[1.75rem] bg-cream p-8 sm:p-12">
          <h2 className="display text-3xl text-ink">Looking ahead</h2>
          <p className="mt-2 text-ink-2">Where DonateCrypto and Global Relief Group are putting effort next.</p>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <div className="card p-6">
              <h3 className="font-bold text-ink">More causes vetted</h3>
              <p className="mt-2 text-ink-2">
                We keep reviewing and onboarding new nonprofits through the{" "}
                <Link href="/for-nonprofits/" className="link">
                  For Nonprofits
                </Link>{" "}
                application, with a focus on countries that have few causes listed today.
              </p>
            </div>
            <div className="card p-6">
              <h3 className="font-bold text-ink">Wider currency support</h3>
              <p className="mt-2 text-ink-2">
                We&apos;re evaluating more cryptocurrencies beyond the {stats.coins} we accept now, based on what donors and
                causes ask for.
              </p>
            </div>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            {history.report && (
              <a href={history.report} className="btn btn-dark" download>
                <Download size={17} /> Download the full report (PDF)
              </a>
            )}
            <Link href="/causes/" className="btn btn-ghost">
              Browse causes
            </Link>
            <Link href="/donate-by-country/" className="btn btn-ghost">
              Donate by country
            </Link>
            <Link href="/how-we-vet-causes/" className="btn btn-ghost">
              <FileText size={17} /> How we vet causes
            </Link>
          </div>
        </section>

        <div className="text-center">
          <Link href="/donate/" className="btn btn-primary px-6 py-4 text-base">
            Make a donation <ArrowRight size={18} />
          </Link>
          <p className="mt-3 text-xs text-muted">Figures last reconciled {monthYear(stats.updated)}.</p>
        </div>
      </div>
    </>
  );
}
