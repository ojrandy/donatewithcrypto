"use client";

// "Crypto from anywhere. Causes everywhere." (#global-reach): the live map, ported from the live
// dcReachMap() script. Country points sized by cause count, donor-region hubs, coins flying along
// arcs (paused off-screen / in background tabs, static routes for reduced motion), hover tooltip,
// and click-to-filter the donate card by that country. Coin logos are our own files, not CoinGecko.
//
// Performance (D-13): live draws everything in one <svg>, so the 79 breathing halos (CSS animations on
// SVG children can't be composited) repaint the whole map, dotted land included, every frame. Here the
// same picture is split into stacked layers: static land (painted once) → arcs (own GPU layer) →
// halos, hub rings and pings as HTML (compositor-only animation) → static dots/hubs (takes input) →
// coins as HTML flown with WAAPI transform keyframes sampled once per flight (no per-frame JS or paint).
// Every infinite animation pauses while the map is off-screen.
import { useEffect, useRef } from "react";
import { PICK_COUNTRY_EVENT } from "@/components/donate/donate-widget";
import { reachCoords, reachHubs } from "@/lib/home-copy";
import { reachLandPath } from "./reach-map-data";

export type ReachPlace = { slug: string; name: string; causes: string[] };
export type ReachCoin = { key: string; ticker: string; color: string };

const NS = "http://www.w3.org/2000/svg";

export function ReachMap({ places, coins }: { places: ReachPlace[]; coins: ReachCoin[] }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const halosRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    const mapBox = boxRef.current;
    const tip = tipRef.current;
    const halos = halosRef.current;
    if (!svg || !mapBox || !tip || !halos) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = (tag: string, attrs: Record<string, string | number>, parent?: Element) => {
      const n = document.createElementNS(NS, tag);
      for (const k in attrs) n.setAttribute(k, String(attrs[k]));
      parent?.appendChild(n);
      return n;
    };
    const q = (id: string) => mapBox.querySelector<SVGGElement>(`#${id}`)!;
    const placesLayer = q("dcReachPlaces");
    const hubLayer = q("dcReachHubs");
    const arcs = q("dcReachArcs");
    const arcSvg = arcs.ownerSVGElement!;
    const arcDefs = arcSvg.querySelector("defs")!;
    const coinLayer = mapBox.querySelector<HTMLDivElement>(".dc-reach-coins")!;
    [placesLayer, hubLayer, arcs, arcDefs, coinLayer, halos].forEach((g) => g.replaceChildren());

    const byCountry = new Map(places.filter((p) => reachCoords[p.name]).map((p) => [p.name, p]));
    const names = [...byCountry.keys()].sort((a, b) => byCountry.get(b)!.causes.length - byCountry.get(a)!.causes.length);
    const boost = svg.getBoundingClientRect().width < 600 ? 1.6 : 1;

    // Largest first, so smaller neighbouring countries sit on top and stay clickable.
    const placeEls: Record<string, Element> = {};
    const haloEls: Record<string, HTMLElement> = {};
    const vb = svg.viewBox.baseVal;
    for (const name of names) {
      const [x, y] = reachCoords[name];
      const r = (2.1 + Math.sqrt(byCountry.get(name)!.causes.length) * 1.05) * boost;
      const R = r * 3.2;
      const halo = document.createElement("i");
      halo.className = "dc-reach-halo";
      halo.style.left = `${((x - R) / vb.width) * 100}%`;
      halo.style.top = `${((y - R) / vb.height) * 100}%`;
      halo.style.width = `${((2 * R) / vb.width) * 100}%`;
      halos.appendChild(halo);
      haloEls[name] = halo;
      const g = el("g", { class: "dc-reach-place", "data-country": name }, placesLayer);
      el("circle", { class: "dot", cx: x, cy: y, r }, g);
      placeEls[name] = g;
    }
    const setHot = (name: string, on: boolean) => {
      placeEls[name]?.classList.toggle("is-hot", on);
      haloEls[name]?.classList.toggle("is-hot", on);
    };
    // HTML marker centred on a viewBox point, sized in viewBox units (scales with the map).
    const marker = (cls: string, x: number, y: number, r: number) => {
      const m = document.createElement("i");
      m.className = cls;
      m.style.left = `${((x - r) / vb.width) * 100}%`;
      m.style.top = `${((y - r) / vb.height) * 100}%`;
      m.style.width = `${((2 * r) / vb.width) * 100}%`;
      halos.appendChild(m);
      return m;
    };
    const hubNames = Object.keys(reachHubs);
    for (const h of hubNames) {
      const [x, y] = reachHubs[h];
      // Breathing ring is HTML (compositor); the static core stays in the SVG.
      marker("dc-reach-ringfx", x, y, 7);
      const g = el("g", { class: "dc-reach-hub" }, hubLayer);
      el("circle", { class: "core", cx: x, cy: y, r: 2.6 }, g);
    }

    /* ---------------------------------------------------------- tooltip + click-to-filter */
    const showTip = (name: string) => {
      const list = byCountry.get(name)!.causes;
      const [px, py] = reachCoords[name];
      const box = svg.getBoundingClientRect();
      const scale = box.width / vb.width;
      const x = Math.max(120, Math.min(box.width - 120, px * scale));
      const y = py * scale + (box.height - vb.height * scale) / 2;
      tip.style.left = `${x}px`;
      tip.style.top = `${y}px`;
      const t = document.createElement("strong");
      t.textContent = name;
      const d = document.createElement("span");
      d.textContent = `${list.length}${list.length === 1 ? " cause" : " causes"}: ${list.slice(0, 3).join(", ")}${list.length > 3 ? "…" : ""}`;
      const e = document.createElement("em");
      e.textContent = "Tap to see them in the list →";
      tip.replaceChildren(t, d, e);
      tip.hidden = false;
    };
    const hideTip = () => {
      tip.hidden = true;
    };
    // Hover/tap picks the NEAREST country, so tightly packed neighbours all work.
    const nearest = (evt: MouseEvent) => {
      const pt = svg.createSVGPoint();
      pt.x = evt.clientX;
      pt.y = evt.clientY;
      const m = svg.getScreenCTM();
      if (!m) return null;
      const p = pt.matrixTransform(m.inverse());
      let best: string | null = null;
      let bestD = 16 * 16;
      for (const name of names) {
        const [cx, cy] = reachCoords[name];
        const dd = (cx - p.x) ** 2 + (cy - p.y) ** 2;
        if (dd < bestD) [bestD, best] = [dd, name];
      }
      return best;
    };
    let hovered: string | null = null;
    const onMove = (e: MouseEvent) => {
      const name = nearest(e);
      if (name === hovered) return;
      if (hovered) setHot(hovered, false);
      hovered = name;
      svg.style.cursor = name ? "pointer" : "";
      if (name) {
        setHot(name, true);
        showTip(name);
      } else hideTip();
    };
    const onLeave = () => {
      if (hovered) setHot(hovered, false);
      hovered = null;
      hideTip();
    };
    const onClick = (e: MouseEvent) => {
      const name = nearest(e);
      if (!name) return;
      window.dispatchEvent(new CustomEvent(PICK_COUNTRY_EVENT, { detail: byCountry.get(name)!.slug }));
      hideTip();
    };
    svg.addEventListener("mousemove", onMove);
    svg.addEventListener("mouseleave", onLeave);
    svg.addEventListener("click", onClick);

    /* ---------------------------------------------------------- coin flights */
    const ticker = document.getElementById("dcReachTickerText");
    const weighted: string[] = [];
    for (const c of names) for (let i = 0; i < Math.min(6, byCountry.get(c)!.causes.length); i++) weighted.push(c);
    const curve = (a: number[], b: number[]) => {
      const mx = (a[0] + b[0]) / 2;
      const my = (a[1] + b[1]) / 2;
      const lift = Math.min(150, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.32);
      return `M${a[0]} ${a[1]} Q${mx} ${my - lift} ${b[0]} ${b[1]}`;
    };
    const pickRoute = () => {
      for (let t = 0; t < 12; t++) {
        const hub = reachHubs[hubNames[Math.floor(Math.random() * hubNames.length)]];
        const dest = weighted[Math.floor(Math.random() * weighted.length)];
        const p = reachCoords[dest];
        if ((p[0] - hub[0]) ** 2 + (p[1] - hub[1]) ** 2 > 90 * 90) return { from: hub, to: p, country: dest };
      }
      return null;
    };
    // Coin glyph: HTML, so its flight is a compositor-only transform animation (no per-frame paint).
    const coinGlyph = (coin: ReachCoin, px: number) => {
      const g = document.createElement("i");
      g.className = "dc-reach-coinfx";
      g.style.width = g.style.height = `${26 * px}px`;
      g.style.borderWidth = `${1.8 * px}px`;
      g.style.borderColor = coin.color;
      const img = document.createElement("img");
      img.src = `/coins/${coin.key}.png`;
      img.alt = "";
      img.decoding = "async";
      g.appendChild(img);
      coinLayer.appendChild(g);
      return g;
    };

    let active = 0;
    let running = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let gradId = 0;
    let disposed = false;
    const timeouts: ReturnType<typeof setTimeout>[] = [];
    const later = (fn: () => void, ms: number) => timeouts.push(setTimeout(fn, ms));
    const anims = new Set<Animation>();
    // Same curve as live's JS easeInOutQuad, applied by the browser instead of a rAF loop.
    const EASE = "cubic-bezier(.455,.03,.515,.955)";
    const SAMPLES = 48;

    const flight = () => {
      if (!running || active >= 6 || !coins.length || !weighted.length) return;
      const r = pickRoute();
      if (!r) return;
      const coin = coins[Math.floor(Math.random() * coins.length)];
      const id = `dcReachG${gradId++ % 40}`;
      arcSvg.querySelector(`#${id}`)?.remove();
      const lg = el("linearGradient", { id, gradientUnits: "userSpaceOnUse", x1: r.from[0], y1: r.from[1], x2: r.to[0], y2: r.to[1] }, arcDefs);
      el("stop", { offset: "0", "stop-color": coin.color, "stop-opacity": "0.15" }, lg);
      el("stop", { offset: "1", "stop-color": "#FFD58A", "stop-opacity": "0.95" }, lg);
      const path = el("path", { class: "dc-reach-arc", d: curve(r.from, r.to), stroke: `url(#${id})` }, arcs) as SVGPathElement;
      const len = path.getTotalLength();
      path.style.strokeDasharray = String(len);
      path.style.strokeDashoffset = "0";
      const dur = 1700 + len * 3.2;
      const timing: KeyframeAnimationOptions = { duration: dur, easing: EASE, fill: "both" };

      // Sample the path once (viewBox → px at the current map width), not every frame.
      const px = mapBox.clientWidth / vb.width;
      const half = 13 * px;
      const frames: Keyframe[] = [];
      for (let i = 0; i <= SAMPLES; i++) {
        const e = i / SAMPLES;
        const pt = path.getPointAtLength(len * e);
        const s = (0.75 + 0.35 * Math.sin(Math.PI * e)) * boost;
        frames.push({ transform: `translate3d(${pt.x * px - half}px, ${pt.y * px - half}px, 0) scale(${s})` });
      }
      const glyph = coinGlyph(coin, px);
      const fly = glyph.animate(frames, timing);
      const draw = path.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], timing);
      anims.add(fly);
      anims.add(draw);
      active++;
      fly.onfinish = () => {
        anims.delete(fly);
        anims.delete(draw);
        if (disposed) return;
        glyph.remove();
        const ping = marker("dc-reach-pingfx", r.to[0], r.to[1], 6);
        ping.addEventListener("animationend", () => ping.remove(), { once: true });
        setHot(r.country, true);
        later(() => setHot(r.country, false), 1400);
        const list = byCountry.get(r.country)!.causes;
        const cause = list[Math.floor(Math.random() * list.length)];
        if (ticker) {
          const badge = document.createElement("span");
          badge.className = "coin";
          badge.style.background = "#fff";
          const bi = document.createElement("img");
          bi.src = `/coins/${coin.key}.png`;
          bi.alt = coin.ticker;
          bi.width = 16;
          bi.height = 16;
          bi.style.cssText = "width:100%;height:100%;object-fit:contain;border-radius:50%;";
          badge.appendChild(bi);
          const b = document.createElement("b");
          b.textContent = coin.ticker;
          ticker.replaceChildren(badge, b, document.createTextNode(` → ${r.country} · ${cause}`));
        }
        path.classList.add("is-fading");
        later(() => {
          draw.cancel();
          path.remove();
        }, 1300);
        active--;
      };
    };
    const start = () => {
      if (running || reduced) return;
      running = true;
      flight();
      timer = setInterval(flight, window.innerWidth < 720 ? 1500 : 950);
    };
    const stop = () => {
      running = false;
      clearInterval(timer);
    };

    // Off-screen: no new flights, and the infinite breathing animations are paused (CSS).
    const pausing = new IntersectionObserver((entries) => entries.forEach((en) => mapBox.toggleAttribute("data-paused", !en.isIntersecting)));
    pausing.observe(mapBox);

    let io: IntersectionObserver | null = null;
    const onVis = () => {
      if (document.hidden) stop();
      else if (mapBox.getBoundingClientRect().top < window.innerHeight) start();
    };
    if (reduced) {
      // Still show where gifts come from: a few static routes, no motion.
      for (let i = 0; i < 10; i++) {
        const rr = pickRoute();
        if (rr) el("path", { class: "dc-reach-arc", d: curve(rr.from, rr.to), stroke: "#F2B85B", "stroke-opacity": ".35" }, arcs);
      }
    } else {
      io = new IntersectionObserver((entries) => entries.forEach((en) => (en.isIntersecting ? start() : stop())), { threshold: 0.15 });
      io.observe(mapBox);
      document.addEventListener("visibilitychange", onVis);
    }

    return () => {
      disposed = true;
      stop();
      anims.forEach((a) => a.cancel());
      io?.disconnect();
      pausing.disconnect();
      timeouts.forEach(clearTimeout);
      document.removeEventListener("visibilitychange", onVis);
      svg.removeEventListener("mousemove", onMove);
      svg.removeEventListener("mouseleave", onLeave);
      svg.removeEventListener("click", onClick);
    };
  }, [places, coins]);

  const vbAttrs = { viewBox: "0 0 1000 372.2", preserveAspectRatio: "xMidYMid meet", "aria-hidden": true, focusable: "false" } as const;
  return (
    <div className="dc-reach-map" id="dcReachMap" ref={boxRef}>
      {/* Layer 1: static land, sizes the box. */}
      <svg className="dc-reach-svg" {...vbAttrs}>
        <defs>
          <radialGradient id="dcReachGlow">
            <stop offset="0" stopColor="#FFD58A" stopOpacity=".95" />
            <stop offset=".45" stopColor="#E8A33D" stopOpacity=".55" />
            <stop offset="1" stopColor="#E8A33D" stopOpacity="0" />
          </radialGradient>
          <filter id="dcReachBlur" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.2" />
          </filter>
        </defs>
        <path className="dc-reach-land" d={reachLandPath} />
      </svg>
      {/* Layer 2: arcs (stroke draw-in, the only thing that still paints, and only a few paths). */}
      <svg className="dc-reach-svg dc-reach-layer" {...vbAttrs}>
        <defs />
        <g id="dcReachArcs" />
      </svg>
      {/* Layer 3: halos, hub rings, arrival pings (HTML, composited). */}
      <div className="dc-reach-halos" ref={halosRef} aria-hidden="true" />
      {/* Layer 4: dots + hub cores; static, takes hover/click. */}
      <svg ref={svgRef} className="dc-reach-svg dc-reach-layer dc-reach-top" id="dcReachSvg" {...vbAttrs}>
        <g id="dcReachPlaces" />
        <g id="dcReachHubs" />
      </svg>
      {/* Layer 5: flying coins (HTML, compositor transform animations). */}
      <div className="dc-reach-coins" aria-hidden="true" />
      <div className="dc-reach-tip" id="dcReachTip" role="status" hidden ref={tipRef} />
    </div>
  );
}
