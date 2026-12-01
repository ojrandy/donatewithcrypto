// DB-rendered cause lists inside the dcg template (T-030). Live renders these server-side from its
// cause data; we render the same markup from the DB so new or edited causes show up (D-14).
//   CauseIndex          → /causes/            #dcgCauses: category jump pills, filter, grouped list (P-22)
//   CategoryCauseCards  → /causes/<category>/ .dcg-cc: one card per cause (P-23)
// Order is live's: categories by `sort`, causes by country name then cause name.
import Link from "next/link";
import type { CauseSummary, Category, Country } from "@/lib/data";
import { CauseFilter } from "./cause-filter";

type Row = CauseSummary & { country: Country | undefined };

function withCountries(causes: CauseSummary[], countries: Country[]): Row[] {
  const bySlug = new Map(countries.map((c) => [c.slug, c]));
  return causes
    .map((c) => ({ ...c, country: bySlug.get(c.countrySlug) }))
    .sort((a, b) => (a.country?.name ?? "").localeCompare(b.country?.name ?? "") || a.name.localeCompare(b.name));
}

function CountryLink({ country }: { country: Country | undefined }) {
  if (!country) return null;
  if (!country.guideSlug) return <>{country.name}</>;
  return (
    <Link href={`/donate-by-country/${country.guideSlug}/`} prefetch={false}>
      {country.name}
    </Link>
  );
}

const plural = (n: number) => `${n} ${n === 1 ? "cause" : "causes"}`;

export function CauseIndex({
  causes,
  categories,
  countries,
}: {
  causes: CauseSummary[];
  categories: Category[];
  countries: Country[];
}) {
  const rows = withCountries(causes, countries);
  const groups = categories
    .map((cat) => ({ cat, rows: rows.filter((r) => r.categorySlug === cat.slug) }))
    .filter((g) => g.rows.length > 0);
  // Live orders the jump pills by cause count (ties keep category order); the groups below follow `sort`.
  const pills = [...groups].sort((a, b) => b.rows.length - a.rows.length);

  return (
    <div className="dcg-causes" id="dcgCauses">
      <nav className="dcg-jump" aria-label="Categories">
        <p className="dcg-jump-label">Jump to a category</p>
        <div className="dcg-pills dcg-pills-sm">
          {pills.map(({ cat, rows }) => (
            <button key={cat.slug} type="button" className="dcg-jump-btn" data-dcg-target={`cat-${cat.slug}`}>
              {cat.name} <span>{rows.length}</span>
            </button>
          ))}
        </div>
      </nav>
      <CauseFilter total={rows.length} />
      {groups.map(({ cat, rows }) => (
        <section key={cat.slug} className="dcg-cause-group" id={`cat-${cat.slug}`}>
          <h2>
            {cat.name} <span className="dcg-cause-n">{plural(rows.length)}</span>
          </h2>
          <p className="dcg-hub-link">
            <Link href={`/causes/${cat.slug}/`} prefetch={false}>
              About {cat.name} causes: what your gift funds and how we choose them &rarr;
            </Link>
          </p>
          <ul className="dcg-cause-list">
            {rows.map((r) => (
              <li key={r.slug} data-s={[r.name, r.country?.name, r.partnerName, cat.name].filter(Boolean).join(" ").toLowerCase()}>
                <Link className="dcg-cause-name" href={`/cause/${r.slug}/`} prefetch={false}>
                  {r.name}
                </Link>
                <span className="dcg-cause-meta">
                  <CountryLink country={r.country} />
                  {r.partnerName && <> &middot; {r.partnerName}</>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="dcg-filter-none" id="dcgCauseNone" hidden>
        No causes match that search. Try a country name or a broader word.
      </p>
    </div>
  );
}

/** "Dec 2025", as live's "verified …" line. */
function monthYear(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
}

export function CategoryCauseCards({ causes, countries }: { causes: CauseSummary[]; countries: Country[] }) {
  return (
    <div className="dcg-cc">
      {withCountries(causes, countries).map((r) => (
        <article key={r.slug} className="dcg-cc-item">
          <p className="dcg-cc-loc">
            <CountryLink country={r.country} />
          </p>
          <h3>
            <Link href={`/cause/${r.slug}/`} prefetch={false}>
              {r.name}
            </Link>
          </h3>
          <p className="dcg-cc-desc">{r.shortDesc}</p>
          {(r.partnerName || r.verifiedOn) && (
            <p className="dcg-cc-partner">
              {r.partnerName && (
                <>
                  Funds handled by <strong>{r.partnerName}</strong>
                </>
              )}
              {r.partnerName && r.verifiedOn && <> &middot; </>}
              {r.verifiedOn && <>verified {monthYear(r.verifiedOn)}</>}
            </p>
          )}
          <Link className="dcg-cc-go" href={`/donate/?cause=${r.slug}`} prefetch={false}>
            Donate to this cause &rarr;
          </Link>
        </article>
      ))}
    </div>
  );
}

/** Category hub stats (live: verified causes, countries, partner organizations). "Global" causes
 *  aren't a country, so live leaves them out of the count (press freedom: 7 causes, 6 countries). */
export function categoryStats(causes: CauseSummary[]) {
  return [
    { num: causes.length, label: "Verified causes" },
    { num: new Set(causes.map((c) => c.countrySlug).filter((s) => s !== "global")).size, label: "Countries" },
    { num: new Set(causes.map((c) => c.partnerName).filter(Boolean)).size, label: "Partner organizations" },
  ];
}
