"use client";

// Live's jump pills carry an inline onclick (scrollIntoView, smooth, block start). The imported HTML
// drops inline handlers, so one delegated listener does the same for every [data-dcg-target] button.
import { useEffect } from "react";

export function DcgJump() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const btn = (e.target as Element | null)?.closest?.("[data-dcg-target]");
      if (!btn) return;
      const target = document.getElementById(btn.getAttribute("data-dcg-target") ?? "");
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}
