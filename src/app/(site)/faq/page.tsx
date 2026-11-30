import type { Metadata } from "next";
import Link from "next/link";
import { getFaq, getPage } from "@/lib/content";
import { FaqList } from "@/components/faq-list";
import { JsonLd, PageHero } from "@/components/ui";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage("page", "faq");
  return {
    title: page?.seo.title ?? "Frequently Asked Questions",
    description: page?.seo.description,
    alternates: { canonical: "/faq/" },
  };
}

export default async function FaqPage() {
  const groups = await getFaq();
  const total = groups.reduce((n, g) => n + g.items.length, 0);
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
      <PageHero
        eyebrow="Help center"
        title="Frequently asked questions"
        lede={`Everything about donating crypto, how causes get chosen, taxes, and how DonateCrypto works — ${total} answers organized by topic below.`}
        crumbs={[{ href: "/faq/", label: "FAQ" }]}
      />
      <div className="container-x py-12 sm:py-16">
        <FaqList groups={groups} />
        <div className="mt-16 rounded-[1.5rem] bg-navy p-8 text-white sm:flex sm:items-center sm:justify-between">
          <div>
            <p className="display text-2xl">Still have a question?</p>
            <p className="mt-1 text-white/70">We reply within 1–2 business days.</p>
          </div>
          <Link href="/contact/" className="btn btn-primary mt-5 sm:mt-0">
            Contact us
          </Link>
        </div>
      </div>
    </>
  );
}
