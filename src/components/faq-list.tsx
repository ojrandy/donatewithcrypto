"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import Link from "next/link";
import type { FaqGroup } from "@/lib/content";

const strip = (html: string) => html.replace(/<[^>]+>/g, " ");

export function FaqList({ groups }: { groups: FaqGroup[] }) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return groups;
    return groups
      .map((g) => ({
        ...g,
        items: g.items.filter((it) => {
          const hay = `${it.q} ${strip(it.a)}`.toLowerCase();
          return words.every((w) => hay.includes(w));
        }),
      }))
      .filter((g) => g.items.length);
  }, [groups, q]);
  const searching = q.trim().length > 0;

  return (
    <div className="grid gap-10 lg:grid-cols-[240px_1fr]">
      <nav aria-label="FAQ topics" className="hidden lg:block">
        <ul className="sticky top-28 space-y-1">
          {groups.map((g) => (
            <li key={g.id}>
              <a href={`#cat-${g.id}`} className="flex justify-between rounded-lg px-3 py-2 text-sm font-medium text-ink-2 hover:bg-cream hover:text-ink">
                {g.title} <span className="text-faint">{g.items.length}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div>
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <label htmlFor="faq-q" className="sr-only">
            Search the FAQ
          </label>
          <input id="faq-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search questions…" className="field pl-10" />
        </div>
        {filtered.length === 0 && (
          <p className="mt-8 text-ink-2">
            No questions match that search. Try a different word, or{" "}
            <Link href="/contact/" className="link">
              contact us
            </Link>{" "}
            directly.
          </p>
        )}
        {filtered.map((g) => (
          <section key={g.id} id={`cat-${g.id}`} className="mt-10 scroll-mt-28">
            <h2 className="display text-2xl text-ink">
              {g.title} <span className="ml-1 align-middle text-sm font-sans font-semibold text-faint">{g.items.length} questions</span>
            </h2>
            <div className="content mt-3">
              {g.items.map((it) => (
                <details key={it.q} open={searching}>
                  <summary>{it.q}</summary>
                  <div dangerouslySetInnerHTML={{ __html: it.a }} />
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
