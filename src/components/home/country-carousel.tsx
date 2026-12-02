"use client";

// "Where your crypto gift goes" (section.dccc): live markup, cards from content/home-countries.json.
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { HomeCountryCard } from "@/lib/content";

export function CountryCarousel({ cards }: { cards: HomeCountryCard[] }) {
  const track = useRef<HTMLUListElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);
  const update = () => {
    const t = track.current;
    if (!t) return;
    setCanPrev(t.scrollLeft > 4);
    setCanNext(t.scrollLeft + t.clientWidth < t.scrollWidth - 4);
  };
  useEffect(() => {
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  const scroll = (dir: number) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.9, behavior: "smooth" });

  return (
    <section className="dccc" aria-labelledby="dcccTitle" lang="en" dir="ltr">
      <div className="dccc-in">
        <div className="dccc-head">
          <div>
            <p className="dccc-eyebrow">Donate by country</p>
            <h2 id="dcccTitle">Where your crypto gift goes</h2>
            <p className="dccc-sub">
              Read about the causes we support in each country, written in the local language, and the verified partners who receive
              the funds.
            </p>
          </div>
          <div className="dccc-nav">
            <Link className="dccc-all" href="/donate-by-country/">
              All countries
            </Link>
            <button type="button" className="dccc-arrow" aria-label="Previous countries" disabled={!canPrev} onClick={() => scroll(-1)}>
              ←
            </button>
            <button type="button" className="dccc-arrow" aria-label="Next countries" disabled={!canNext} onClick={() => scroll(1)}>
              →
            </button>
          </div>
        </div>
        <ul className="dccc-track" tabIndex={0} aria-label="Country posts" ref={track} onScroll={() => requestAnimationFrame(update)}>
          {cards.map((c) => (
            <li key={c.post}>
              <Link className="dccc-card" href={`/donate-by-country/${c.post}/`}>
                <div className="dccc-img">
                  {c.image && (
                    <Image
                      src={c.image}
                      alt={c.alt}
                      width={768}
                      height={576}
                      sizes="(max-width:520px) 84vw, (max-width:760px) 50vw, (max-width:1000px) 33vw, 280px"
                      style={c.objectPosition ? { objectPosition: c.objectPosition } : undefined}
                    />
                  )}
                  <div className={`dccc-ph${c.image ? " has-img" : ""}`}>
                    <span className="dccc-logo">
                      {/* eslint-disable-next-line @next/next/no-img-element -- 20px brand mark, as live */}
                      <img src="/brand/dc-mini-logo.webp" alt="" width={20} height={20} />
                      DonatewithCrypto
                    </span>
                    <span className="dccc-name">
                      {c.flag && (
                        // eslint-disable-next-line @next/next/no-img-element -- 30×22 flag, as live
                        <img className="dccc-flag" src={c.flag} alt="" width={30} height={22} />
                      )}
                      <span className="dccc-names">
                        <b lang={c.name.lang ?? undefined} dir={c.name.dir ?? undefined}>
                          {c.name.text}
                        </b>
                        {c.localName && (
                          <small lang={c.localName.lang ?? undefined} dir={c.localName.dir ?? undefined}>
                            {c.localName.text}
                          </small>
                        )}
                      </span>
                    </span>
                  </div>
                </div>
                <div className="dccc-body">
                  <h3 className="dccc-title" lang={c.titleLang ?? undefined} dir={c.titleDir ?? undefined}>
                    {c.title}
                  </h3>
                  <p className="dccc-ex" lang={c.exLang ?? undefined} dir={c.exDir ?? undefined}>
                    {c.excerpt}
                  </p>
                  <span className="dccc-more" lang={c.moreLang ?? undefined}>
                    {c.more}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
