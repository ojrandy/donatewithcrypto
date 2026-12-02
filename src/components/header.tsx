"use client";

// Live header (P-01) + phone menu (P-02): markup and class names copied from header.dch-root on
// donatecrypto.co (old live site); styles in src/styles/dc/header.css. Behavior mirrors the live inline script:
// click/tap toggles a dropdown, Escape or a click elsewhere closes it, hover opens on desktop (CSS).
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { accountLink, donateHref, navAbout, navCategories, navGuides } from "@/lib/nav";

type DdKey = "causes" | "guides" | "about";

function Chevron() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Header() {
  const [openDd, setOpenDd] = useState<DdKey | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const [seenPath, setSeenPath] = useState(pathname);
  const btnRefs = useRef<Partial<Record<DdKey, HTMLButtonElement | null>>>({});
  const burgerRef = useRef<HTMLButtonElement>(null);

  // Close everything after navigating (adjust state during render, not in an effect).
  if (pathname !== seenPath) {
    setSeenPath(pathname);
    setOpenDd(null);
    setMenuOpen(false);
  }

  useEffect(() => {
    const onDocClick = () => setOpenDd(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpenDd((cur) => {
        if (cur) btnRefs.current[cur]?.focus();
        return null;
      });
      setMenuOpen((open) => {
        if (open) burgerRef.current?.focus();
        return false;
      });
    };
    document.addEventListener("click", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const dd = (key: DdKey, label: string, panelId: string, panelClass: string, panel: React.ReactNode) => {
    const open = openDd === key;
    return (
      <div
        className={`dch-dd${open ? " dch-dd-open" : ""}`}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null) && openDd === key) setOpenDd(null);
        }}
      >
        <button
          ref={(el) => {
            btnRefs.current[key] = el;
          }}
          type="button"
          className="dch-dd-btn"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={(e) => {
            e.nativeEvent.stopImmediatePropagation();
            setOpenDd(open ? null : key);
          }}
        >
          {label} <Chevron />
        </button>
        <div className={panelClass} id={panelId}>
          {panel}
        </div>
      </div>
    );
  };

  const links = (items: { href: string; label: string }[]) =>
    items.map((l) => (
      <Link key={l.href} href={l.href}>
        {l.label}
      </Link>
    ));

  const closeMenu = () => setMenuOpen(false);
  const mLinks = (items: { href: string; label: string }[]) =>
    items.map((l) => (
      <Link key={l.href} href={l.href} onClick={closeMenu}>
        {l.label}
      </Link>
    ));

  return (
    <header className="dch-root">
      <div className="dch-wrap">
        <Link href="/" className="dch-brand">
          <div className="dch-brand-row">
            <Image src="/brand/dc-logo-header.webp" alt="DonatewithCrypto" className="dch-brand-logo" width={192} height={46} priority unoptimized />
          </div>
          <span className="dch-brand-tagline">Where cryptocurrency meets compassion</span>
        </Link>
        <nav className="dch-nav" aria-label="Main">
          {dd(
            "causes",
            "Causes",
            "dchDdCauses",
            "dch-dd-panel dch-dd-wide dch-dd-cats",
            <>
              <div className="dch-dd-col dch-dd-browse">
                <p className="dch-dd-h">Browse</p>
                <Link href="/causes/">All causes</Link>
                <Link href="/donate-by-country/">Donate by country</Link>
                <Link href={donateHref}>Donate now</Link>
              </div>
              <div className="dch-dd-col">
                <p className="dch-dd-h">By category</p>
                <div className="dch-dd-catgrid">{links(navCategories)}</div>
              </div>
            </>,
          )}
          {dd(
            "guides",
            "Guides",
            "dchDdGuides",
            "dch-dd-panel dch-dd-wide dch-dd-guides",
            <>
              <div className="dch-dd-col">
                <p className="dch-dd-h">Start here</p>
                {links(navGuides.startHere)}
                <p className="dch-dd-h">Help</p>
                {links(navGuides.help)}
                <Link href="/guides/" className="dch-dd-all">
                  All guides →
                </Link>
              </div>
              <div className="dch-dd-col">
                <p className="dch-dd-h">Coin by coin</p>
                <div className="dch-dd-coingrid">{links(navGuides.coins)}</div>
              </div>
              <div className="dch-dd-col">
                <p className="dch-dd-h">From your app</p>
                {links(navGuides.apps)}
                <p className="dch-dd-h">Tax &amp; safety</p>
                {links(navGuides.tax)}
              </div>
            </>,
          )}
          <Link href="/#how-it-works">How It Works</Link>
          {dd("about", "About", "dchDdAbout", "dch-dd-panel", <div className="dch-dd-col">{links(navAbout)}</div>)}
          <Link href="/faq/">FAQ</Link>
          <Link href={accountLink.href} id="dchAccountLink">
            {accountLink.label}
          </Link>
          <Link href={donateHref} className="dch-cta">
            Donate Now
          </Link>
        </nav>
        <button
          ref={burgerRef}
          type="button"
          className="dch-burger"
          id="dchBurgerBtn"
          aria-label="Menu"
          aria-expanded={menuOpen}
          aria-controls="dchMobileMenu"
          onClick={() => setMenuOpen((v) => !v)}
        >
          <svg width="24" height="18" viewBox="0 0 24 18" aria-hidden="true" focusable="false">
            <rect width="24" height="2.4" rx="1.2" />
            <rect y="7.8" width="24" height="2.4" rx="1.2" />
            <rect y="15.6" width="24" height="2.4" rx="1.2" />
          </svg>
        </button>
      </div>
      <div className={`dch-mobile-menu${menuOpen ? " dch-open" : ""}`} id="dchMobileMenu">
        <Link href={donateHref} onClick={closeMenu}>
          Browse Causes
        </Link>
        <details className="dch-m-sec">
          <summary>Causes by category</summary>
          <div className="dch-m-list">
            <Link href="/causes/" onClick={closeMenu}>
              All causes
            </Link>
            <Link href="/donate-by-country/" onClick={closeMenu}>
              Donate by country
            </Link>
            <p className="dch-m-h">By category</p>
            {mLinks(navCategories)}
          </div>
        </details>
        <details className="dch-m-sec">
          <summary>Guides</summary>
          <div className="dch-m-list">
            <p className="dch-m-h">Start here</p>
            <Link href="/guides/" onClick={closeMenu}>
              All guides
            </Link>
            {mLinks(navGuides.startHere)}
            <p className="dch-m-h">Coin by coin</p>
            {mLinks(navGuides.coins)}
            <p className="dch-m-h">From your app</p>
            {mLinks(navGuides.apps)}
            <p className="dch-m-h">Help</p>
            {mLinks(navGuides.help)}
            <p className="dch-m-h">Tax &amp; safety</p>
            {mLinks(navGuides.tax)}
          </div>
        </details>
        <Link href="/#how-it-works" onClick={closeMenu}>
          How It Works
        </Link>
        <details className="dch-m-sec">
          <summary>About</summary>
          <div className="dch-m-list">{mLinks(navAbout)}</div>
        </details>
        <Link href="/faq/" onClick={closeMenu}>
          FAQ
        </Link>
        <Link href={accountLink.href} id="dchAccountLinkMobile" onClick={closeMenu}>
          {accountLink.label}
        </Link>
        <Link href={donateHref} className="dch-m-cta" onClick={closeMenu}>
          Donate Now
        </Link>
      </div>
    </header>
  );
}
