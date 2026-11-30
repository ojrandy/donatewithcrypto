"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, BadgeCheck, Search } from "lucide-react";
import { money, num } from "@/lib/format";

export type CountryCard = {
  slug: string;
  name: string;
  localName: string | null;
  localLang: string | null;
  localDir: string | null;
  region: string;
  distributed: number;
  guideSlug: string | null;
  categories: string[];
  causes: { slug: string; name: string; category: string; desc: string; partner: string | null; raised: number; donors: number }[];
};

export function CountriesExplorer({ countries, regions }: { countries: CountryCard[]; regions: string[] }) {
  const [q, setQ] = useState("");
  const [region, setRegion] = useState("");

  const results = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return countries.filter((c) => {
      if (region && c.region !== region) return false;
      if (!words.length) return true;
      const hay = `${c.name} ${c.localName ?? ""} ${c.categories.join(" ")} ${c.causes.map((x) => `${x.name} ${x.partner ?? ""}`).join(" ")}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [countries, q, region]);

  return (
    <div>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative lg:w-[380px]">
          <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <label htmlFor="dbc-q" className="sr-only">
            Search countries
          </label>
          <input id="dbc-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a country or cause…" className="field pl-10" />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by region">
          <button type="button" className="chip" aria-pressed={!region} onClick={() => setRegion("")}>
            All
          </button>
          {regions.map((r) => (
            <button key={r} type="button" className="chip" aria-pressed={region === r} onClick={() => setRegion(region === r ? "" : r)}>
              {r}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-5 text-sm text-muted" aria-live="polite">
        {results.length} {results.length === 1 ? "country" : "countries"}
      </p>

      <ul className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {results.map((c) => (
          <li key={c.slug} id={c.slug} className="card flex scroll-mt-28 flex-col p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-xl font-bold text-ink">
                {c.name}
                {c.localName && c.localName !== c.name && (
                  <span lang={c.localLang ?? undefined} dir={c.localDir ?? undefined} className="ml-2 text-base font-normal text-muted">
                    {c.localName}
                  </span>
                )}
              </h2>
              <span className="shrink-0 rounded-full bg-cream px-2.5 py-1 text-xs font-semibold text-ink-2">{c.region}</span>
            </div>
            <div className="mt-3 flex gap-6 text-sm">
              <p>
                <strong className="text-lg text-ink tabular">{c.causes.length}</strong> <span className="text-muted">causes</span>
              </p>
              <p>
                <strong className="text-lg text-ink tabular">{money(c.distributed)}</strong> <span className="text-muted">donated</span>
              </p>
            </div>
            <p className="mt-2 text-sm text-muted">{c.categories.join(" · ")}</p>
            <ul className="mt-4 space-y-2">
              {c.causes.map((x) => (
                <li key={x.slug}>
                  <details className="group rounded-xl border border-line bg-paper">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2.5 text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">
                      <span>{x.name}</span>
                      <span className="shrink-0 text-xs font-medium text-muted">{x.category}</span>
                    </summary>
                    <div className="space-y-2 border-t border-line px-3.5 py-3 text-sm leading-relaxed text-ink-2">
                      <p>{x.desc}</p>
                      {x.partner && (
                        <p className="flex gap-1.5 text-muted">
                          <BadgeCheck size={16} className="mt-0.5 shrink-0 text-success" />
                          Funds handled by: {x.partner}
                        </p>
                      )}
                      <p className="text-muted">
                        <strong className="text-ink">{money(x.raised)}</strong> raised · {num(x.donors)} donors
                      </p>
                      <div className="flex flex-wrap gap-4 pt-1">
                        <Link href={`/donate/?cause=${x.slug}`} className="link">
                          Donate to this cause
                        </Link>
                        <Link href={`/cause/${x.slug}/`} className="link">
                          Cause details
                        </Link>
                      </div>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
            {c.guideSlug && (
              <Link href={`/donate-by-country/${c.guideSlug}/`} className="link mt-auto inline-flex items-center gap-1.5 pt-5 text-sm">
                Read about {c.name} <ArrowRight size={15} />
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
