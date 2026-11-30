"use client";

// "Causes donors are backing this year" (section.dcx#dcxTop): live markup from the live dcx script.
// Lead causes first, the rest shuffled once per visit (live does the same). The Donate button picks
// the cause in the homepage donate card; without JS it falls back to /donate/?cause=.
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CauseFund, type CauseTotals } from "@/components/donate/cause-fund";
import { PICK_CAUSE_EVENT } from "@/components/donate/donate-widget";

export type TopCauseCard = {
  slug: string;
  lead: boolean;
  image: string | null;
  name: string;
  country: string;
  category: string;
  desc: string;
  org: string | null;
  verified: string;
  totals: CauseTotals;
};

function shuffle<T>(a: T[]) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

export function TopCauses({ cards, goalYear }: { cards: TopCauseCard[]; goalYear: number }) {
  const [order, setOrder] = useState(cards);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);
  const rail = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Shuffle after hydration so server and client markup agree; same visible effect as live.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-off random order on mount, as live
    setOrder([...cards.filter((c) => c.lead), ...shuffle(cards.filter((c) => !c.lead))]);
  }, [cards]);

  const update = () => {
    const r = rail.current;
    if (!r) return;
    setCanPrev(r.scrollLeft > 4);
    setCanNext(r.scrollLeft + r.clientWidth < r.scrollWidth - 4);
  };
  useEffect(update, []);

  const scroll = (dir: number) => rail.current?.scrollBy({ left: dir * rail.current.clientWidth * 0.9, behavior: "smooth" });

  return (
    <section className="dcx dcx-sec" id="dcxTop">
      <div className="dcx-wrap">
        <div className="dcx-head">
          <div>
            <span className="dcx-live">Live totals</span>
            <h2>Causes donors are backing this year</h2>
          </div>
          <div className="dcx-arrows">
            <button type="button" aria-label="Previous causes" disabled={!canPrev} onClick={() => scroll(-1)}>
              &#8592;
            </button>
            <button type="button" aria-label="More causes" disabled={!canNext} onClick={() => scroll(1)}>
              &#8594;
            </button>
          </div>
        </div>
        <div className="dcx-rail" tabIndex={0} aria-label="Causes" ref={rail} onScroll={update}>
          {order.map((c) => {
            const url = `/cause/${c.slug}/`;
            const reached = c.totals.goal > 0 && c.totals.year >= c.totals.goal;
            return (
              <article className="dcx-card" key={c.slug}>
                <Link className="dcx-media" href={url} tabIndex={-1} aria-hidden="true">
                  {c.image && <Image src={c.image} alt="" width={768} height={512} sizes="(max-width: 560px) 85vw, 300px" />}
                  <span className="dcx-chip">{c.category}</span>
                  <span className="dcx-place">{c.country}</span>
                  {reached && <span className="dcx-reached">&#10003; Goal for {goalYear} reached</span>}
                </Link>
                <div className="dcx-body">
                  <h3>
                    <Link href={url}>{c.name}</Link>
                  </h3>
                  <p className="dcx-meta">
                    {c.org && (
                      <>
                        <b>&#10003;</b> Organization: {c.org}
                      </>
                    )}
                    {c.verified && (
                      <>
                        <br />
                        Verified {c.verified}
                      </>
                    )}
                  </p>
                  <p className="dcx-desc">{c.desc}</p>
                  <div className="dcx-fund">
                    <CauseFund t={c.totals} goalYear={goalYear} />
                  </div>
                  <div className="dcx-btns">
                    <a
                      className="dcx-donate"
                      href={`/donate/?cause=${c.slug}`}
                      onClick={(e) => {
                        if (!document.getElementById("dcDonateCard")) return;
                        e.preventDefault();
                        window.dispatchEvent(new CustomEvent(PICK_CAUSE_EVENT, { detail: c.slug }));
                      }}
                    >
                      Donate
                    </a>
                    <Link className="dcx-more" href={url}>
                      Details
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
