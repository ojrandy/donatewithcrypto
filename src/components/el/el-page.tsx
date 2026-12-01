// Elementor pages (P-30…P-33, T-035): about, how-we-vet, for-nonprofits, faq, contact and the legal
// pages. Live = one Elementor container with an HTML widget (.dcX-root); we render that HTML as imported
// (content/pages/page-<slug>.json `el`, scripts/import-elementor-pages.mjs, D-19) inside live's Astra
// page skeleton. `.dce-shell` carries live's <body> classes (elementor-pages.css is scoped to it) and
// `.el-<slug>` scopes the page's own stylesheet. Live's inline scripts are client components (behaviors).
import "@/styles/dc/elementor-pages.css";
import * as cheerio from "cheerio";
import type { ReactNode } from "react";
import { getSiteStats, type SiteStats } from "@/lib/data";
import { money, moneyShort, num } from "@/lib/format";

/** About's figures that live fills from its own data (data-dc-live="…"); ours come from the DB (D-05). */
const LIVE: Record<string, (s: SiteStats) => string> = {
  headline: (s) => moneyShort(s.totalDonated),
  total: (s) => money(s.totalDonated),
  donors: (s) => num(s.donors),
  grants: (s) => `${num(s.grants)}+`,
  grants_n: (s) => num(s.grants),
};

function fillLive(html: string, stats: SiteStats) {
  if (!html.includes("data-dc-live")) return html;
  const $ = cheerio.load(html, null, false);
  $("[data-dc-live]").each((_, el) => {
    const f = LIVE[$(el).attr("data-dc-live") ?? ""];
    if (f) $(el).text(f(stats));
  });
  return $.html();
}

export async function ElPage({
  slug,
  el,
  children,
}: {
  slug: string;
  el: { elementorId?: string; bodyClass: string; html: string };
  /** behaviour components (live's inline scripts) */
  children?: ReactNode;
}) {
  const stats = await getSiteStats();
  return (
    <div className={`dce-shell ${el.bodyClass} el-${slug}`}>
      <div id="page" className="hfeed site">
        <div id="content" className="site-content">
          <div className="ast-container">
            <div id="primary" className="content-area primary">
              <div className="site-main">
                <article className="page type-page status-publish ast-article-single">
                  <header className="entry-header ast-no-thumbnail ast-no-title ast-header-without-markup" />
                  <div className="entry-content clear" itemProp="text" dangerouslySetInnerHTML={{ __html: fillLive(el.html, stats) }} />
                </article>
              </div>
            </div>
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}
