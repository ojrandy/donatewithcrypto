// Guide article ×32 (P-29, T-034): live's dcg template (D-14, D-18).
import type { Metadata } from "next";
import { liveMetadata } from "@/lib/seo";
import { notFound } from "next/navigation";
import { getPage, listPages } from "@/lib/content";
import { DcgArticle } from "@/components/dcg/dcg-article";

export async function generateStaticParams() {
  const guides = await listPages("guide");
  return guides.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: PageProps<"/guides/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPage("guide", slug);
  if (!page) return {};
  return liveMetadata(page.path, {
    title: page.seo.title,
    description: page.seo.description,
    alternates: { canonical: page.path },
    openGraph: { type: "article", title: page.seo.title, description: page.seo.description, modifiedTime: page.modified },
  });
}

export default async function GuidePage({ params }: PageProps<"/guides/[slug]">) {
  const { slug } = await params;
  const page = await getPage("guide", slug);
  if (!page?.dcg) notFound();
  return <DcgArticle page={{ ...page, dcg: page.dcg }} />;
}
