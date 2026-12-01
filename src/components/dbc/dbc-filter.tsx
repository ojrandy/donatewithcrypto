"use client";

// /donate-by-country/ search + region chips (live .dbc-tools). Live filters the server-rendered cards
// in place with an inline script; this does the same (match data-region and data-search, hide with
// style.display, "Showing n of N countries", empty message) so the 79 cards stay plain server HTML.
import { useRef, useState, type ReactNode } from "react";

export function DbcFilter({ regions, total, children }: { regions: string[]; total: number; children: ReactNode }) {
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState("");
  const [shown, setShown] = useState(total);
  const emptyRef = useRef<HTMLParagraphElement>(null);

  function apply(nextQuery: string, nextRegion: string) {
    setQuery(nextQuery);
    setRegion(nextRegion);
    const q = nextQuery.trim().toLowerCase();
    let n = 0;
    document.querySelectorAll<HTMLLIElement>("#dbcGrid .dbc-card").forEach((card) => {
      const ok = (!nextRegion || card.dataset.region === nextRegion) && (!q || (card.dataset.search ?? "").includes(q));
      card.style.display = ok ? "" : "none";
      if (ok) n++;
    });
    setShown(n);
    if (emptyRef.current) emptyRef.current.style.display = n ? "none" : "block";
  }

  return (
    <>
      <div className="dbc-tools">
        <label htmlFor="dbcSearch" className="screen-reader-text" style={{ position: "absolute", left: -9999 }}>
          Search countries
        </label>
        <input
          id="dbcSearch"
          className="dbc-search"
          type="search"
          placeholder="Search a country or cause…"
          autoComplete="off"
          value={query}
          onChange={(e) => apply(e.target.value, region)}
        />
        <div className="dbc-chips" role="group" aria-label="Filter by region">
          {["", ...regions].map((r) => (
            <button
              key={r || "all"}
              type="button"
              className="dbc-chip"
              data-region={r}
              aria-pressed={region === r}
              onClick={() => apply(query, r)}
            >
              {r || "All"}
            </button>
          ))}
        </div>
      </div>
      <p className="dbc-count" id="dbcCount" aria-live="polite">
        Showing {shown} of {total} countries
      </p>
      {children}
      <p className="dbc-empty" id="dbcEmpty" ref={emptyRef}>
        No country matches that search.
      </p>
    </>
  );
}
