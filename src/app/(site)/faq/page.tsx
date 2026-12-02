// FAQ (P-31, T-035): live's Elementor page (.dcq-root) with its accordion + search (FaqBehavior), D-19.
// The FAQPage JSON-LD comes from content/faq.json, the same questions the page shows.
import "@/styles/dc/el-faq.css";
import type { Metadata } from "next";
import { liveMetadata } from "@/lib/seo";
import { notFound } from "next/navigation";
import { getFaq, getPage } from "@/lib/content";
import { ElPage } from "@/components/el/el-page";
import { FaqBehavior } from "@/components/el/el-behaviors";
import { JsonLd } from "@/components/ui";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage("page", "faq");
  return liveMetadata("/faq/", {
    title: page?.seo.title ?? "Frequently Asked Questions",
    description: page?.seo.description,
    alternates: { canonical: "/faq/" },
  });
}

export default async function FaqPage() {
  const [page, groups] = await Promise.all([getPage("page", "faq"), getFaq()]);
  if (!page?.el) notFound();
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: groups.flatMap((g) =>
            g.items.map((it) => ({
              "@type": "Question",
              name: it.q,
              acceptedAnswer: { "@type": "Answer", text: it.a.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() },
            })),
          ),
        }}
      />
      <ElPage slug="faq" el={page.el}>
        <FaqBehavior />
      </ElPage>
    </>
  );
}
