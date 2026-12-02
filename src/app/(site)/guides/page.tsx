// Guides index (P-28, T-034): live's dcg template (D-14, D-18).
import type { Metadata } from "next";
import { liveMetadata } from "@/lib/seo";
import { notFound } from "next/navigation";
import { getPage } from "@/lib/content";
import { DcgArticle } from "@/components/dcg/dcg-article";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage("page", "guides");
  return liveMetadata("/guides/", {
    title: page?.seo.title ?? "Crypto Donation Guides",
    description: page?.seo.description,
    alternates: { canonical: "/guides/" },
  });
}

export default async function GuidesIndex() {
  const page = await getPage("page", "guides");
  if (!page?.dcg) notFound();
  return <DcgArticle page={{ ...page, dcg: page.dcg }} />;
}
