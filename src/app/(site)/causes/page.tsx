import type { Metadata } from "next";
import Link from "next/link";
import { getCategories, getCauseSummaries, getCountries, getSiteStats } from "@/lib/data";
import { getPage } from "@/lib/content";
import { CausesExplorer } from "@/components/causes-explorer";
import { CategoryIcon, PageHero } from "@/components/ui";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage("page", "causes");
  return {
    title: page?.seo.title ?? "All causes",
    description: page?.seo.description,
    alternates: { canonical: "/causes/" },
  };
}

export default async function CausesPage() {
  const [causes, categories, countries, stats] = await Promise.all([
    getCauseSummaries(),
    getCategories(),
    getCountries(),
    getSiteStats(),
  ]);
  const counts = new Map<string, number>();
  for (const c of causes) counts.set(c.categorySlug, (counts.get(c.categorySlug) ?? 0) + 1);

  return (
    <>
      <PageHero
        eyebrow="All causes"
        title="Every Cause You Can Support With Crypto"
        lede={`${stats.causes} verified causes in ${stats.countries} countries across ${stats.categories} categories. Each one names the organization that receives the funds, and every cause is reviewed before it’s listed.`}
        crumbs={[{ href: "/causes/", label: "Causes" }]}
      >
        <div className="mt-8 flex flex-wrap gap-2">
          {categories.map((c) => (
            <Link key={c.slug} href={`/causes/${c.slug}/`} className="chip">
              <CategoryIcon svg={c.icon} className="h-4 w-4 text-amber-deep" />
              {c.name} <span className="text-faint">{counts.get(c.slug) ?? 0}</span>
            </Link>
          ))}
        </div>
      </PageHero>
      <section className="container-x py-12">
        <CausesExplorer causes={causes} categories={categories} countries={countries} />
        <p className="mx-auto mt-12 max-w-3xl text-center text-sm leading-relaxed text-muted">
          Crypto donations are irreversible once confirmed on-chain. DonateCrypto does not give tax or legal advice. See{" "}
          <Link href="/how-we-vet-causes/" className="link">
            how we vet causes
          </Link>
          .
        </p>
      </section>
    </>
  );
}
