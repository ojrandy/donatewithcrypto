"use client";

// /impact/ "Search a country or cause" (live #dciSearch). Live filters the server-rendered country
// <details> in place: hide non-matches, open matches when the query is over 2 characters, show the
// empty line when nothing matches. Same behaviour here, so the 80 countries stay plain server HTML.
export function DciSearch() {
  function filter(value: string) {
    const q = value.trim().toLowerCase();
    let n = 0;
    document.querySelectorAll<HTMLDetailsElement>("#dciCountries .dci-country").forEach((d) => {
      const hit = !q || (d.dataset.search ?? "").includes(q);
      d.style.display = hit ? "" : "none";
      if (hit) n++;
      if (q && hit && q.length > 2) d.open = true;
    });
    const empty = document.getElementById("dciEmpty");
    if (empty) empty.style.display = n ? "none" : "block";
  }
  return (
    <>
      <label htmlFor="dciSearch" style={{ position: "absolute", left: -9999 }}>
        Search a country or cause
      </label>
      <input
        id="dciSearch"
        className="dci-search"
        type="search"
        placeholder="Search a country or cause…"
        autoComplete="off"
        onInput={(e) => filter(e.currentTarget.value)}
      />
    </>
  );
}
