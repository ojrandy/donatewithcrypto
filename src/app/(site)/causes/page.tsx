// Causes index (P-22, T-030): live's dcg template. Frame and copy from content/pages/page-causes.json
// (`dcg`, scripts/import-dcg.mjs); the grouped list and the numbers come from the DB (D-05, D-14).
import type { Metadata } from "next";
import { liveMetadata } from "@/lib/seo";
import { notFound } from "next/navigation";
import { getCategories, getCauseSummaries, getCountries, getSiteStats } from "@/lib/data";
import { getPage } from "@/lib/content";
import { DcgPage } from "@/components/dcg/dcg-page";
import { CauseIndex } from "@/components/dcg/cause-lists";
import { JsonLd } from "@/components/ui";
import { site } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage("page", "causes");
  return liveMetadata("/causes/", {
    title: page?.seo.title ?? "All causes",
    description: page?.seo.description,
    alternates: { canonical: "/causes/" },
  });
}

export default async function CausesPage() {
  const [page, causes, categories, countries, stats] = await Promise.all([
    getPage("page", "causes"),
    getCauseSummaries(),
    getCategories(),
    getCountries(),
    getSiteStats(),
  ]);
  if (!page?.dcg) notFound();

  return (
    <>
      <DcgPage
        dcg={page.dcg}
        stats={[
          { num: stats.causes, label: "Verified causes" },
          { num: stats.countries, label: "Countries" },
          { num: stats.categories, label: "Categories" },
        ]}
        list={<CauseIndex causes={causes} categories={categories} countries={countries} />}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: page.dcg.title,
          url: `${site.url}/causes/`,
          isPartOf: { "@id": `${site.url}/#website` },
        }}
      />
    </>
  );
}
