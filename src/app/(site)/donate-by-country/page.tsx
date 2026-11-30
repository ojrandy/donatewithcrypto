import type { Metadata } from "next";
import { getCategories, getCauseSummaries, getCountries, getSiteStats } from "@/lib/data";
import { getCountryMeta } from "@/lib/content";
import { CountriesExplorer, type CountryCard } from "@/components/countries-explorer";
import { JsonLd, PageHero } from "@/components/ui";
import { money } from "@/lib/format";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Donate Crypto by Country: 79 Countries",
  description:
    "Choose a country and donate Bitcoin, ETH or USDT to vetted local causes. See the partners who receive the funds, what they have achieved, and give with no platform fee.",
  alternates: { canonical: "/donate-by-country/" },
};

const REGION_ORDER = ["Africa", "Americas", "Asia", "Europe", "Middle East", "Oceania"];

export default async function CountriesPage() {
  const [countries, causes, cats, stats, meta] = await Promise.all([
    getCountries(),
    getCauseSummaries(),
    getCategories(),
    getSiteStats(),
    getCountryMeta(),
  ]);
  const catName = new Map(cats.map((c) => [c.slug, c.name]));
  const cards: CountryCard[] = countries
    .filter((c) => c.slug !== "global")
    .map((c) => {
      const list = causes.filter((x) => x.countrySlug === c.slug);
      return {
        slug: c.slug,
        name: c.name,
        ...(meta[c.slug] ?? { localName: null, localLang: null, localDir: null }),
        region: c.region,
        distributed: c.distributed,
        guideSlug: c.guideSlug,
        categories: [...new Set(list.map((x) => catName.get(x.categorySlug) ?? ""))].filter(Boolean),
        causes: list.map((x) => ({
          slug: x.slug,
          name: x.name,
          category: catName.get(x.categorySlug) ?? "",
          desc: x.shortDesc,
          partner: x.partnerName,
          raised: x.totalRaised,
          donors: x.donors,
        })),
      };
    })
    .filter((c) => c.causes.length > 0);
  const regions = REGION_ORDER.filter((r) => cards.some((c) => c.region === r));

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: "Donate crypto by country",
          numberOfItems: cards.length,
          itemListElement: cards.map((c, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: c.name,
            url: c.guideSlug ? `${site.url}/donate-by-country/${c.guideSlug}/` : `${site.url}/donate-by-country/#${c.slug}`,
          })),
        }}
      />
      <PageHero
        eyebrow="Donate by country"
        title={`Donate crypto to causes in ${cards.length} countries`}
        lede="Choose a country to see the vetted causes there, the organizations that receive the funds and what they have achieved. Every gift goes to the cause you pick, with no platform fee."
        crumbs={[{ href: "/donate-by-country/", label: "Donate by country" }]}
      >
        <dl className="mt-8 grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            [String(cards.length), "countries"],
            [String(stats.causes), "vetted causes"],
            [money(stats.totalDonated), `donated since ${stats.sinceYear}`],
            [String(stats.coins), "cryptocurrencies accepted"],
          ].map(([n, l]) => (
            <div key={l} className="rounded-2xl border border-line bg-white p-4">
              <dd className="display text-2xl text-ink">{n}</dd>
              <dt className="text-sm text-muted">{l}</dt>
            </div>
          ))}
        </dl>
      </PageHero>
      <section className="container-x py-12">
        <CountriesExplorer countries={cards} regions={regions} />
      </section>
    </>
  );
}
