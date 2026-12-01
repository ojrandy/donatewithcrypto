"use client";

// Cause page (P-24) interactivity, as live's dcx script: numbers count up from 0 and the goal bar
// fills the first time they are 25% visible (1.8s, ease-out cubic; skipped for reduced motion).
// The server-rendered values are final, so without JS the page shows the right numbers.
// Live also polls its own /wp-json/dc/v1/live endpoint for new totals; we don't (D-04, D-15).
import { useEffect, useRef } from "react";

const fmt = (v: number, money: boolean) => (money ? "$" : "") + Math.round(v).toLocaleString("en-US");
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window);

function onFirstView(el: Element, run: () => void) {
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      run();
    },
    { threshold: 0.25 },
  );
  io.observe(el);
  return () => io.disconnect();
}

export function DcxNum({
  value,
  money = false,
  className,
  as: Tag = "b",
}: {
  value: number;
  money?: boolean;
  className?: string;
  as?: "b" | "div" | "span";
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    let raf = 0;
    const stop = onFirstView(el, () => {
      let t0: number | null = null;
      const step = (ts: number) => {
        t0 ??= ts;
        const p = Math.min(1, (ts - t0) / 1800);
        el.textContent = fmt(value * (1 - Math.pow(1 - p, 3)), money);
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    });
    return () => {
      stop();
      cancelAnimationFrame(raf);
    };
  }, [value, money]);
  return (
    <Tag ref={ref as React.Ref<never>} className={className}>
      {fmt(value, money)}
    </Tag>
  );
}

export function DcxFill({ pct }: { pct: number }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    el.style.width = "0";
    const stop = onFirstView(el, () => {
      el.style.width = `${pct}%`;
    });
    return () => {
      stop();
      el.style.width = `${pct}%`;
    };
  }, [pct]);
  return <i ref={ref} style={{ width: `${pct}%` }} />;
}

export function ShareUrl({ url }: { url: string }) {
  return (
    <input type="text" id="dccpShareUrl" readOnly value={url} onClick={(e) => e.currentTarget.select()} />
  );
}
