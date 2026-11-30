import { cx } from "@/lib/format";

/** Heart-and-coin mark: compassion (heart) holding crypto (coin). */
export function LogoMark({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={className}>
      <path
        d="M20 35.5s-13.5-8.2-15.9-17.3C2.5 12 6.2 6.5 12 6.5c3.6 0 6.2 2 8 4.6 1.8-2.6 4.4-4.6 8-4.6 5.8 0 9.5 5.5 7.9 11.7C33.5 27.3 20 35.5 20 35.5Z"
        fill={light ? "#FFFFFF" : "#16244D"}
      />
      <circle cx="20" cy="19" r="8.2" fill="#E8A33D" />
      <path
        d="M17.6 14.6h3.6c1.6 0 2.6.9 2.6 2.1 0 .9-.5 1.6-1.3 1.9 1 .3 1.7 1.1 1.7 2.1 0 1.5-1.2 2.5-3 2.5h-3.6v-8.6Zm1.9 1.5v2h1.5c.7 0 1.1-.4 1.1-1s-.4-1-1.1-1h-1.5Zm0 3.4v2.2h1.7c.8 0 1.3-.4 1.3-1.1s-.5-1.1-1.3-1.1h-1.7ZM18.6 13.2h1.2v1.6h-1.2zM20.6 13.2h1.2v1.6h-1.2zM18.6 23h1.2v1.6h-1.2zM20.6 23h1.2v1.6h-1.2z"
        fill="#0E1A3A"
      />
    </svg>
  );
}

export function Logo({ light = false, className }: { light?: boolean; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2.5", className)}>
      <LogoMark light={light} className="h-9 w-9 shrink-0" />
      <span className={cx("display text-[1.35rem] leading-none", light ? "text-white" : "text-ink")}>
        Donate<span className="text-amber-deep">Crypto</span>
      </span>
    </span>
  );
}
