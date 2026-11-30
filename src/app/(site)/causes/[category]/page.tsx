import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getCategories, getCauseSummaries, getCountries } from "@/lib/data";
import { getPage } from "@/lib/content";
import { CausesExplorer } from "@/components/causes-explorer";
import { ArrowLink, CategoryIcon, ContentHtml, JsonLd, PageHero } from "@/components/ui";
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
  return {
    title: page?.seo.title ?? `${cat.name} causes`,
    description: page?.seo.description ?? cat.shortDesc,
    alternates: { canonical: `/causes/${category}/` },
  };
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
  if (!cat) notFound();
  const list = causes.filter((c) => c.categorySlug === category);

  return (
    <>
      <PageHero
        eyebrow={`${list.length} causes · ${cat.shortDesc}`}
        title={page?.hero.title ?? `${cat.name} causes`}
        lede={page?.hero.lede || page?.seo.description}
        updated={page?.hero.updated}
        crumbs={[
          { href: "/causes/", label: "Causes" },
          { href: `/causes/${cat.slug}/`, label: cat.name },
        ]}
      >
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="#causes" className="btn btn-primary">
            See the {list.length} causes
          </Link>
          <Link href="/donate/" className="btn btn-ghost">
            Donate now
          </Link>
        </div>
      </PageHero>

      {page?.html && (
        <section className="container-x grid gap-12 py-14 lg:grid-cols-[1fr_300px]">
          <ContentHtml html={page.html} className="max-w-3xl" />
          <aside className="hidden lg:block">
            <div className="card sticky top-28 p-5">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-warn-bg text-amber-deep">
                <CategoryIcon svg={cat.icon} className="h-5 w-5" />
              </span>
              <p className="mt-3 font-bold text-ink">{cat.name}</p>
              <p className="mt-1 text-sm text-muted">
                {list.length} vetted causes in {new Set(list.map((c) => c.countrySlug)).size} countries.
              </p>
              <Link href="#causes" className="btn btn-dark mt-4 w-full">
                Browse causes
              </Link>
              <ArrowLink href="/how-we-vet-causes/" className="mt-4 text-sm">
                How we choose them
              </ArrowLink>
            </div>
          </aside>
        </section>
      )}

      <section id="causes" className="border-t border-line bg-cream/50 py-14">
        <div className="container-x">
          <h2 className="display mb-6 text-3xl text-ink">
            {cat.name} causes you can support with crypto
          </h2>
          <CausesExplorer causes={list} categories={cats} countries={countries} initialCategory={cat.slug} hideCategoryFilter />
        </div>
      </section>

      {page?.faq && page.faq.length > 0 && (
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
          name: page?.hero.title ?? cat.name,
          url: `${site.url}/causes/${cat.slug}/`,
          isPartOf: { "@id": `${site.url}/#website` },
        }}
      />
    </>
  );
}
