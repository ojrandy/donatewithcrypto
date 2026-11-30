"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { CauseSummary, Category, Country } from "@/lib/data";
import { CategoryIcon, CauseCard } from "./ui";

type Props = {
  causes: CauseSummary[];
  categories: Pick<Category, "slug" | "name" | "icon">[];
  countries: Pick<Country, "slug" | "name">[];
  initialCategory?: string;
  hideCategoryFilter?: boolean;
};

const SORTS = {
  name: { label: "A–Z", fn: (a: CauseSummary, b: CauseSummary) => a.name.localeCompare(b.name) },
  raised: { label: "Most raised", fn: (a: CauseSummary, b: CauseSummary) => b.totalRaised - a.totalRaised },
  need: {
    label: "Furthest from goal",
    fn: (a: CauseSummary, b: CauseSummary) => a.yearRaised / (a.yearGoal || 1) - b.yearRaised / (b.yearGoal || 1),
  },
} as const;

export function CausesExplorer({ causes, categories, countries, initialCategory = "", hideCategoryFilter }: Props) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState(initialCategory);
  const [country, setCountry] = useState("");
  const [sort, setSort] = useState<keyof typeof SORTS>("name");
  const [limit, setLimit] = useState(24);

  const catBySlug = useMemo(() => new Map(categories.map((c) => [c.slug, c])), [categories]);
  const countryBySlug = useMemo(() => new Map(countries.map((c) => [c.slug, c])), [countries]);
  const usedCountries = useMemo(() => {
    const used = new Set(causes.map((c) => c.countrySlug));
    return countries.filter((c) => used.has(c.slug));
  }, [causes, countries]);

  const results = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return causes
      .filter((c) => {
        if (cat && c.categorySlug !== cat) return false;
        if (country && c.countrySlug !== country) return false;
        if (!words.length) return true;
        const hay = `${c.name} ${c.shortDesc} ${c.partnerName ?? ""} ${countryBySlug.get(c.countrySlug)?.name ?? ""} ${catBySlug.get(c.categorySlug)?.name ?? ""}`.toLowerCase();
        return words.every((w) => hay.includes(w));
      })
      .sort(SORTS[sort].fn);
  }, [causes, q, cat, country, sort, catBySlug, countryBySlug]);

  return (
    <div>
      <div className="card grid gap-3 p-4 sm:grid-cols-[1fr_200px_180px]">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <label htmlFor="cx-q" className="sr-only">
            Search causes
          </label>
          <input
            id="cx-q"
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(24);
            }}
            placeholder="Search by cause, country or partner…"
            className="field pl-10"
          />
        </div>
        <label htmlFor="cx-country" className="sr-only">
          Country
        </label>
        <select id="cx-country" value={country} onChange={(e) => setCountry(e.target.value)} className="field">
          <option value="">All countries</option>
          {usedCountries.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <label htmlFor="cx-sort" className="sr-only">
          Sort
        </label>
        <select id="cx-sort" value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)} className="field">
          {Object.entries(SORTS).map(([k, v]) => (
            <option key={k} value={k}>
              Sort: {v.label}
            </option>
          ))}
        </select>
      </div>

      {!hideCategoryFilter && (
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          <button type="button" className="chip" aria-pressed={!cat} onClick={() => setCat("")}>
            All
          </button>
          {categories.map((c) => (
            <button key={c.slug} type="button" className="chip" aria-pressed={cat === c.slug} onClick={() => setCat(cat === c.slug ? "" : c.slug)}>
              <CategoryIcon svg={c.icon} className="h-4 w-4" />
              {c.name}
            </button>
          ))}
        </div>
      )}

      <p className="mt-6 text-sm text-muted" aria-live="polite">
        {results.length ? `Showing ${Math.min(limit, results.length)} of ${results.length} causes` : "No causes match that search."}
      </p>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {results.slice(0, limit).map((c) => (
          <li key={c.slug}>
            <CauseCard cause={c} category={catBySlug.get(c.categorySlug)} country={countryBySlug.get(c.countrySlug)} />
          </li>
        ))}
      </ul>
      {results.length > limit && (
        <div className="mt-8 text-center">
          <button type="button" onClick={() => setLimit((l) => l + 24)} className="btn btn-ghost">
            Load more causes
          </button>
        </div>
      )}
    </div>
  );
}
