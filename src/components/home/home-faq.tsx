"use client";

// Homepage "Common questions" (#dcFaqList): live markup; each item toggles independently, as live.
import { useState } from "react";

export function HomeFaq({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<Set<number>>(new Set());
  return (
    <div id="dcFaqList" className="dc-reveal">
      {items.map((item, i) => {
        const isOpen = open.has(i);
        return (
          <div key={item.q} className={`dc-faq-item${isOpen ? " dc-open" : ""}`}>
            <button
              type="button"
              className="dc-faq-q"
              aria-expanded={isOpen}
              onClick={() =>
                setOpen((prev) => {
                  const next = new Set(prev);
                  if (isOpen) next.delete(i);
                  else next.add(i);
                  return next;
                })
              }
            >
              <span>{item.q}</span>
              <span className="dc-faq-icon" aria-hidden="true">
                +
              </span>
            </button>
            <div className="dc-faq-a">{item.a}</div>
          </div>
        );
      })}
    </div>
  );
}
