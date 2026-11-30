import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPage } from "@/lib/content";
import { Article } from "@/components/article";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage("page", "guides");
  return {
    title: page?.seo.title ?? "Crypto Donation Guides",
    description: page?.seo.description,
    alternates: { canonical: "/guides/" },
  };
}

export default async function GuidesIndex() {
  const page = await getPage("page", "guides");
  if (!page) notFound();
  return <Article page={page} crumbs={[{ href: "/guides/", label: "Guides" }]} />;
}
