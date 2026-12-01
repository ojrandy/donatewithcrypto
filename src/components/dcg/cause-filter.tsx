"use client";

// /causes/ filter box (live .dcg-filter). Live filters the server-rendered list in place with a small
// inline script; this does the same thing (match on each row's data-s, hide empty groups, update the
// count and the "no match" line) so the 280 rows stay plain server HTML.
import { useEffect, useRef, useState } from "react";

const plural = (n: number) => `${n} ${n === 1 ? "cause" : "causes"}`;

export function CauseFilter({ total }: { total: number }) {
  const [count, setCount] = useState(total);
  const inputRef = useRef<HTMLInputElement>(null);

  function filter(value: string) {
    const q = value.trim().toLowerCase();
    const root = document.getElementById("dcgCauses");
    if (!root) return;
    let n = 0;
    root.querySelectorAll<HTMLLIElement>(".dcg-cause-list li").forEach((li) => {
      const match = !q || (li.dataset.s ?? "").includes(q);
      li.hidden = !match;
      if (match) n++;
    });
    root.querySelectorAll<HTMLElement>(".dcg-cause-group").forEach((g) => {
      g.hidden = !g.querySelector("li:not([hidden])");
    });
    const none = document.getElementById("dcgCauseNone");
    if (none) none.hidden = n > 0;
    setCount(n);
  }

  // The 404 page's search form sends ?q= here (D-20): start filtered.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q && inputRef.current) {
      inputRef.current.value = q;
      filter(q);
    }
  }, []);

  return (
    <div className="dcg-filter">
      <label htmlFor="dcgCauseFilter">Filter by cause, country or partner</label>
      <input
        type="search"
        id="dcgCauseFilter"
        ref={inputRef}
        placeholder="e.g. water, Kenya, Red Cross"
        autoComplete="off"
        onInput={(e) => filter(e.currentTarget.value)}
      />
      <p className="dcg-filter-count" id="dcgCauseCount" aria-live="polite">
        {plural(count)}
      </p>
    </div>
  );
}
