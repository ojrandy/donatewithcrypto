// Category hub ×19 (P-23, T-030): live's dcg template. Frame, article and FAQ from
// content/pages/category-<slug>.json (`dcg`, scripts/import-dcg.mjs); the cause cards and the
// numbers come from the DB (D-05, D-14).
import type { Metadata } from "next";
import { liveMetadata } from "@/lib/seo";
import { notFound } from "next/navigation";
import { getCategories, getCauseSummaries, getCountries } from "@/lib/data";
import { getPage } from "@/lib/content";
import { DcgPage } from "@/components/dcg/dcg-page";
import { CategoryCauseCards, categoryStats } from "@/components/dcg/cause-lists";
import { JsonLd } from "@/components/ui";
import { site } from "@/lib/site";

export async function generateStaticParams() {
  const cats = await getCategories();
  return cats.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/causes/[category]">): Promise<Metadata> {
  const { category } = await params;
  const [page, cats] = await Promise.all([getPage("category", category), getCategories()]);
  const cat = cats.find((c) => c.slug === category);
  if (!cat) return {};
  return liveMetadata(`/causes/${category}/`, {
    title: page?.seo.title ?? `${cat.name} causes`,
    description: page?.seo.description ?? cat.shortDesc,
    alternates: { canonical: `/causes/${category}/` },
  });
}

export default async function CategoryPage({ params }: PageProps<"/causes/[category]">) {
  const { category } = await params;
  const [cats, causes, countries, page] = await Promise.all([
    getCategories(),
    getCauseSummaries(),
    getCountries(),
    getPage("category", category),
  ]);
  const cat = cats.find((c) => c.slug === category);
  if (!cat || !page?.dcg) notFound();
  const list = causes.filter((c) => c.categorySlug === category);

  return (
    <>
      <DcgPage
        dcg={page.dcg}
        stats={categoryStats(list)}
        list={<CategoryCauseCards causes={list} countries={countries} />}
      />
      {page.faq.length > 0 && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: page.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
          }}
        />
      )}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: page.dcg.title,
          url: `${site.url}/causes/${cat.slug}/`,
          isPartOf: { "@id": `${site.url}/#website` },
        }}
      />
    </>
  );
}
