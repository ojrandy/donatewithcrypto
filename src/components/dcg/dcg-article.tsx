// dcg template page backed only by content (guides index, 32 guides, editorial policy; T-034/T-035):
// JSON-LD + DcgPage. Live's stat strip is mostly editorial ("~10 min", "bc1"); the few that are site
// figures come from the DB instead of the live snapshot (D-05, D-18).
import type { ContentPage, DcgContent } from "@/lib/content";
import { getSiteStats, type SiteStats } from "@/lib/data";
import { JsonLd } from "@/components/ui";
import { site } from "@/lib/site";
import { DcgPage, type DcgStat } from "./dcg-page";

/** Stat labels whose number is a site figure, keyed by live's exact label. */
const DB_STATS: Record<string, (s: SiteStats) => string> = {
  "Verified causes": (s) => String(s.causes),
  "Cryptocurrencies accepted": (s) => String(s.coins),
  "Coins we accept": (s) => String(s.coins),
  "Coins we accept, one network each": (s) => String(s.coins),
  "Coins it applies to": (s) => String(s.coins),
  "Platform fee": (s) => `${s.feePercent}%`,
  "Our platform fee": (s) => `${s.feePercent}%`,
};

export function dbStats(stats: DcgContent["stats"], s: SiteStats): DcgStat[] {
  return stats.map((x) => ({ label: x.label, num: DB_STATS[x.label]?.(s) ?? x.num }));
}

export async function DcgArticle({ page }: { page: ContentPage & { dcg: DcgContent } }) {
  const stats = await getSiteStats();
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": page.kind === "guide" ? "Article" : "WebPage",
          headline: page.dcg.title,
          name: page.seo.title,
          description: page.seo.description,
          url: `${site.url}${page.path}`,
          dateModified: page.dcg.updated.iso || page.modified,
          publisher: { "@id": `${site.url}/#organization` },
          ...(page.kind === "guide" ? { author: { "@id": `${site.url}/#organization` } } : {}),
        }}
      />
      {page.faq.length > 0 && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: page.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
          }}
        />
      )}
      <DcgPage dcg={page.dcg} stats={dbStats(page.dcg.stats, stats)} />
    </>
  );
}
