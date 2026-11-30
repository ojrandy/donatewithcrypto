"use client";

import { useEffect } from "react";

/** Live footer behavior: accordions start closed at ≤780px and open above; the year is filled in on load. */
export function FooterClient() {
  useEffect(() => {
    const year = document.getElementById("dcfYear");
    if (year) year.textContent = String(new Date().getFullYear());
    const mq = window.matchMedia("(max-width: 780px)");
    const sync = () =>
      document.querySelectorAll<HTMLDetailsElement>(".dcf-acc").forEach((d) => {
        d.open = !mq.matches;
      });
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return null;
}
