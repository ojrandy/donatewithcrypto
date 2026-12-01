import "server-only";
// Country posts (T-032, D-16): the imported live body has one cause tracker (.dcct) per cause, in the
// post's language ("collectés depuis…", "Objectif 2026:"). Live fills the figures from its own data;
// we keep live's translated labels and put the DB figures (D-05) into the same data-dc-* elements.
import * as cheerio from "cheerio";
import type { CauseSummary } from "@/lib/data";

const usd = (v: number) => "$" + Math.round(v).toLocaleString("en-US");
const int = (v: number) => Math.round(v).toLocaleString("en-US");

/** Live's "updated" date in the post's language ("1 décembre 2026"); undefined if the locale is unknown. */
function longDate(iso: string, lang: string) {
  try {
    return new Date(iso).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  } catch {
    return undefined;
  }
}

/**
 * @param snapshotIso the date live's "updated" stamp shows in the saved copy (the import day), so it
 *        can be found in the translated text and replaced by `updatedIso` (when the totals last changed).
 */
export function fillTrackers(html: string, causes: CauseSummary[], lang: string, updatedIso: string, snapshotIso: string) {
  if (!html.includes("dcct")) return html;
  const bySlug = new Map(causes.map((c) => [c.slug, c]));
  const $ = cheerio.load(html, null, false);
  $(".dcct").each((_, el) => {
    const t = $(el);
    const c = bySlug.get(t.attr("data-dc-slug") ?? "");
    if (!c) return;
    const raised = usd(c.totalRaised);
    t.find("[data-dc-cause]").text(raised);
    t.find("[data-dc-donors]").text(int(c.donors));
    t.find("[data-dc-year]").text(usd(c.yearRaised));
    t.find("[data-dc-goal]").text(usd(c.yearGoal));
    // live: one decimal (15.3%)
    const pct = c.yearGoal > 0 ? Math.min(100, Math.round((c.yearRaised / c.yearGoal) * 1000) / 10) : 0;
    t.find("[data-dc-fill]").attr("style", `width:${pct}%`);
    const track = t.find(".dcct-track");
    track.attr("aria-label", (track.attr("aria-label") ?? "").replace(/^\$[\d,]+/, raised));
    const live = t.find(".dcct-live");
    const from = longDate(snapshotIso, lang);
    const to = longDate(updatedIso, lang);
    if (from && to && live.text().includes(from)) live.text(live.text().replace(from, to));
  });
  return $.html();
}
