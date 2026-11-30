"use client";

// Astra's scroll-to-top button (#ast-scroll-top), as on every live page: shows after 300px of scroll.
import { useEffect, useState } from "react";

export function ScrollTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 300);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const toTop = () => window.scrollTo({ top: 0, behavior: "smooth" });
  return (
    <div
      id="ast-scroll-top"
      tabIndex={0}
      role="button"
      className="ast-scroll-top-icon ast-scroll-to-top-right"
      data-on-devices="both"
      style={{ display: show ? "block" : "none" }}
      onClick={toTop}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toTop();
        }
      }}
    >
      <span className="ast-icon icon-arrow">
        <svg className="ast-arrow-svg" xmlns="http://www.w3.org/2000/svg" width="26px" height="16.043px" viewBox="57 35.171 26 16.043" aria-hidden="true">
          <path d="M57.5,38.193l12.5,12.5l12.5-12.5l-2.5-2.5l-10,10l-10-10L57.5,38.193z" />
        </svg>
      </span>
      <span className="screen-reader-text">Scroll to Top</span>
    </div>
  );
}
