import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPage } from "@/lib/content";
import { getCategories } from "@/lib/data";
import { withToc } from "@/components/article";
import { ApplicationForm } from "@/components/forms";
import { ContentHtml, PageHero } from "@/components/ui";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage("page", "for-nonprofits");
  return {
    title: page?.seo.title ?? "For Nonprofits",
    description: page?.seo.description,
    alternates: { canonical: "/for-nonprofits/" },
  };
}

export default async function ForNonprofitsPage() {
  const [page, cats] = await Promise.all([getPage("page", "for-nonprofits"), getCategories()]);
  if (!page) notFound();
  // Split the imported copy where the old form lived and drop our own form in its place.
  const marker = page.html.search(/<h2[^>]*>\s*Apply to be listed\s*<\/h2>/);
  const nextH2 = marker >= 0 ? page.html.indexOf("<h2", marker + 5) : -1;
  const before = marker >= 0 ? page.html.slice(0, marker) : page.html;
  const after = nextH2 >= 0 ? page.html.slice(nextH2) : "";

  return (
    <>
      <PageHero
        eyebrow={page.hero.eyebrow || "For Nonprofits"}
        title={page.hero.title}
        lede={page.hero.lede}
        crumbs={[{ href: "/for-nonprofits/", label: "For Nonprofits" }]}
      >
        <a href="#apply" className="btn btn-primary mt-8">
          Apply to be listed
        </a>
      </PageHero>
      <div className="container-x py-12 sm:py-16">
        <ContentHtml html={withToc(before).html} className="mx-auto max-w-3xl" />
        <section id="apply" className="card mx-auto my-14 max-w-3xl scroll-mt-28 p-6 sm:p-10">
          <p className="eyebrow">Free to apply</p>
          <h2 className="display mt-2 text-3xl text-ink">Apply to be listed</h2>
          <p className="mt-2 mb-8 text-ink-2">No cost to apply, and we never take a cut of what&apos;s raised for your cause.</p>
          <ApplicationForm categories={cats.map((c) => c.name)} />
        </section>
        {after && <ContentHtml html={after} className="mx-auto max-w-3xl" />}
      </div>
    </>
  );
}
