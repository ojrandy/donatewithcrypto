import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPage } from "@/lib/content";
import { Article } from "@/components/article";

/** Editorial pages carried over from the old site, rendered with the shared article layout. */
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
  return { title: page.seo.title, description: page.seo.description, alternates: { canonical: page.path } };
}

export default async function ContentPage({ params }: PageProps<"/[page]">) {
  const { page: slug } = await params;
  const page = await getPage("page", slug);
  if (!page) notFound();
  return <Article page={page} crumbs={[{ href: page.path, label: page.title }]} />;
}
