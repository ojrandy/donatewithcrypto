// Content pages (T-035): About, How we vet, the legal pages (live Elementor pages, P-30/P-33, D-19) and
// Editorial policy (live dcg template, D-14/D-18).
import "@/styles/dc/el-about.css";
import "@/styles/dc/el-how-we-vet-causes.css";
import "@/styles/dc/el-privacy-policy.css";
import "@/styles/dc/el-terms-of-use.css";
import "@/styles/dc/el-cookie-policy.css";
import "@/styles/dc/el-accessibility.css";
import type { Metadata } from "next";
import { liveMetadata } from "@/lib/seo";
import { notFound } from "next/navigation";
import { getPage } from "@/lib/content";
import { ElPage } from "@/components/el/el-page";
import { DcgArticle } from "@/components/dcg/dcg-article";
import { JsonLd } from "@/components/ui";
import { site } from "@/lib/site";

const PAGES = [
  "about",
  "how-we-vet-causes",
  "editorial-policy",
  "terms-of-use",
  "privacy-policy",
  "cookie-policy",
  "accessibility",
] as const;

export function generateStaticParams() {
  return PAGES.map((page) => ({ page }));
}

export async function generateMetadata({ params }: PageProps<"/[page]">): Promise<Metadata> {
  const { page: slug } = await params;
  const page = await getPage("page", slug);
  if (!page) return {};
  return liveMetadata(page.path, { title: page.seo.title, description: page.seo.description });
}

export default async function ContentPage({ params }: PageProps<"/[page]">) {
  const { page: slug } = await params;
  if (!(PAGES as readonly string[]).includes(slug)) notFound();
  const page = await getPage("page", slug);
  if (!page) notFound();
  if (page.dcg) return <DcgArticle page={{ ...page, dcg: page.dcg }} />;
  if (!page.el) notFound();
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": slug === "about" ? "AboutPage" : "WebPage",
          name: page.seo.title,
          description: page.seo.description,
          url: `${site.url}${page.path}`,
          dateModified: page.modified,
          publisher: { "@id": `${site.url}/#organization` },
        }}
      />
      <ElPage slug={slug} el={page.el} />
    </>
  );
}
