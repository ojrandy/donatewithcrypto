// Live "dcg" template (P-22, P-23; later guides P-28/P-29 and editorial policy): the .dcg-root frame
// that wraps the causes index, category hubs and guides. Markup and class names are live's; content
// comes from content/pages/*.json `dcg` (scripts/import-dcg.mjs, D-14). Styles: src/styles/dc/dcg.css
// (ported verbatim). Live adds body.dc-guide-page and Astra's .entry-content wrapper; we keep both
// wrappers because the ported Astra element rules are keyed on .entry-content (D-09).
import "@/styles/dc/dcg-parts.css"; // must load before dcg.css
import "@/styles/dc/dcg.css"; // live <style id="dc-guides-css">
import Link from "next/link";
import type { ReactNode } from "react";
import type { DcgContent } from "@/lib/content";
import { site } from "@/lib/site";
import { DcgJump } from "./dcg-jump";

/** Where a DB-rendered list goes inside the imported body HTML. */
const MARK = "<!--dcg:causes-->";

export type DcgStat = { num: ReactNode; label: string };

export function DcgPage({ dcg, stats, list }: { dcg: DcgContent; stats?: DcgStat[]; list?: ReactNode }) {
  const shownStats = stats ?? dcg.stats;
  const [before, after] = dcg.body.split(MARK);
  return (
    <div className="dc-guide-page">
      <article className="page ast-article-single">
        <div className="entry-content clear">
          <div className="dcg-root">
            <div className="dcg-wrap">
              {dcg.eyebrow && <div className="dcg-eyebrow">{dcg.eyebrow}</div>}
              <h1 className="dcg-title">{dcg.title}</h1>
              {dcg.lede && <p className="dcg-lede" dangerouslySetInnerHTML={{ __html: dcg.lede }} />}
              {dcg.updated.iso && (
                <p className="dcg-updated">
                  By <Link href="/about/">{site.org.legalName}</Link> &middot; Last updated:{" "}
                  <time dateTime={dcg.updated.iso}>{dcg.updated.text}</time>
                </p>
              )}
              {shownStats.length > 0 && (
                <div className="dcg-stats">
                  {shownStats.map((s) => (
                    <div key={s.label}>
                      <div className="dcg-stat-num">{s.num}</div>
                      <div className="dcg-stat-label">{s.label}</div>
                    </div>
                  ))}
                </div>
              )}
              {after === undefined ? (
                <div className="dcg-body" dangerouslySetInnerHTML={{ __html: dcg.body }} />
              ) : (
                // The list must be a direct child of .dcg-body (live), so the HTML around it goes in
                // display:contents parts; overrides.css gives their children live's `.dcg-body > *` rule.
                <div className="dcg-body">
                  <div className="dcg-part" dangerouslySetInnerHTML={{ __html: before }} />
                  {list}
                  <div className="dcg-part" dangerouslySetInnerHTML={{ __html: after }} />
                </div>
              )}
              <div className="dcg-after" dangerouslySetInnerHTML={{ __html: dcg.after }} />
            </div>
          </div>
        </div>
      </article>
      <DcgJump />
    </div>
  );
}
