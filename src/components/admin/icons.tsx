import type { SVGProps } from "react";

/**
 * Bespoke duotone icon set for the dashboard (replaces the stock icon library there).
 * 24px grid, rounded strokes, a soft tinted fill ("duo") behind the line for depth.
 */
export type IconProps = Omit<SVGProps<SVGSVGElement>, "children"> & { size?: number; strokeWidth?: number };

function Svg({ size = 20, strokeWidth = 1.7, children, ...rest }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={rest["aria-label"] ? undefined : true}
      {...rest}
    >
      {children}
    </svg>
  );
}
const D = ({ d }: { d: string }) => <path d={d} fill="currentColor" fillOpacity={0.16} stroke="none" />;

/* navigation */
export const LayoutDashboard = (p: IconProps) => (
  <Svg {...p}>
    <D d="M4 4h7v9H4zM13 4h7v5h-7z" />
    <path d="M4 4h7v9H4zM13 4h7v5h-7zM13 12h7v8h-7zM4 16h7v4H4z" />
  </Svg>
);
export const Coins = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="9.5" cy="9.5" r="6" fill="currentColor" fillOpacity={0.16} stroke="none" />
    <circle cx="9.5" cy="9.5" r="6" />
    <path d="M9.5 6.6v5.8M7.8 8.2h2.9a1.2 1.2 0 0 1 0 2.4H8" />
    <path d="M15.2 9.2a6 6 0 1 1-5.6 8.3" />
  </Svg>
);
export const HeartHandshake = (p: IconProps) => (
  <Svg {...p}>
    <D d="M12 20s-7.5-4.4-8.8-9.7C2.4 6.8 4.6 4 7.6 4c1.8 0 3.2 1 4.4 2.6C13.2 5 14.6 4 16.4 4c3 0 5.2 2.8 4.4 6.3C19.5 15.6 12 20 12 20z" />
    <path d="M12 20s-7.5-4.4-8.8-9.7C2.4 6.8 4.6 4 7.6 4c1.8 0 3.2 1 4.4 2.6C13.2 5 14.6 4 16.4 4c3 0 5.2 2.8 4.4 6.3C19.5 15.6 12 20 12 20z" />
    <path d="M8.5 11.5l2 2 1.2-1 1.8 1.8" />
  </Svg>
);
export const Wallet = (p: IconProps) => (
  <Svg {...p}>
    <D d="M3 8a2 2 0 0 1 2-2h13v4H3z" />
    <path d="M3 8a2 2 0 0 1 2-2h12v3M3 8v9a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1V10a1 1 0 0 0-1-1H5a2 2 0 0 1-2-1z" />
    <circle cx="16" cy="14.2" r="1.1" fill="currentColor" />
  </Svg>
);
export const FileText = (p: IconProps) => (
  <Svg {...p}>
    <D d="M6 3h8l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
    <path d="M14 3v4a1 1 0 0 0 1 1h4M6 3h8l5 5v11a2 2 0 0 1-2 2H7a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2zM8 13h8M8 17h5" />
  </Svg>
);
export const Inbox = (p: IconProps) => (
  <Svg {...p}>
    <D d="M3 13l2.4-7.2A2 2 0 0 1 7.3 4.5h9.4a2 2 0 0 1 1.9 1.3L21 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <path d="M3 13l2.4-7.2A2 2 0 0 1 7.3 4.5h9.4a2 2 0 0 1 1.9 1.3L21 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 13h5l1.2 2.5h5.6L16 13h5" />
  </Svg>
);
export const Mail = (p: IconProps) => (
  <Svg {...p}>
    <D d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1l-9 6-9-6z" />
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <path d="M3.5 7.5L12 13.2l8.5-5.7" />
  </Svg>
);
export const Settings = (p: IconProps) => (
  <Svg {...p}>
    <D d="M4 8a3 3 0 1 0 6 0 3 3 0 0 0-6 0zM14 16a3 3 0 1 0 6 0 3 3 0 0 0-6 0z" />
    <path d="M4 8h-0M10 8h10M4 16h10M20 16h0" />
    <circle cx="7" cy="8" r="3" />
    <circle cx="17" cy="16" r="3" />
  </Svg>
);

/* actions & chrome */
export const Search = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="10.5" cy="10.5" r="6.5" fill="currentColor" fillOpacity={0.12} />
    <path d="M15.5 15.5L20 20" />
  </Svg>
);
export const Download = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 4v10M7.5 10.5L12 15l4.5-4.5" />
    <path d="M4 15v2.5A2.5 2.5 0 0 0 6.5 20h11a2.5 2.5 0 0 0 2.5-2.5V15" />
  </Svg>
);
export const Image = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="3" fill="currentColor" fillOpacity={0.14} />
    <circle cx="9" cy="10" r="1.6" />
    <path d="M4 17l5-4.5 3.5 3 3-2.5L20 16" />
  </Svg>
);
export const Plus = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);
export const ArrowLeft = (p: IconProps) => (
  <Svg {...p}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </Svg>
);
export const ArrowRight = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Svg>
);
export const ChevronLeft = (p: IconProps) => (
  <Svg {...p}>
    <path d="M14.5 6l-6 6 6 6" />
  </Svg>
);
export const ChevronRight = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9.5 6l6 6-6 6" />
  </Svg>
);
export const ExternalLink = (p: IconProps) => (
  <Svg {...p}>
    <path d="M13 4h7v7M20 4l-9 9" />
    <path d="M18 14v3a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3h3" />
  </Svg>
);
export const LogOut = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10 4H7a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h3" />
    <path d="M14 8l4 4-4 4M18 12H9" />
  </Svg>
);
export const Lock = (p: IconProps) => (
  <Svg {...p}>
    <rect x="5" y="10.5" width="14" height="9.5" rx="3" fill="currentColor" fillOpacity={0.16} />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    <circle cx="12" cy="15.2" r="1.2" fill="currentColor" />
  </Svg>
);
export const ShieldCheck = (p: IconProps) => (
  <Svg {...p}>
    <D d="M12 3l7 2.8v5.6c0 4.2-3 7.6-7 9.6-4-2-7-5.4-7-9.6V5.8z" />
    <path d="M12 3l7 2.8v5.6c0 4.2-3 7.6-7 9.6-4-2-7-5.4-7-9.6V5.8z" />
    <path d="M8.8 12l2.2 2.2 4.2-4.4" />
  </Svg>
);
export const ShieldAlert = (p: IconProps) => (
  <Svg {...p}>
    <D d="M12 3l7 2.8v5.6c0 4.2-3 7.6-7 9.6-4-2-7-5.4-7-9.6V5.8z" />
    <path d="M12 3l7 2.8v5.6c0 4.2-3 7.6-7 9.6-4-2-7-5.4-7-9.6V5.8z" />
    <path d="M12 8.5v4.2" />
    <circle cx="12" cy="15.6" r="0.6" fill="currentColor" />
  </Svg>
);
export const Loader2 = ({ className, ...p }: IconProps) => (
  <Svg {...p} className={className}>
    <path d="M12 3a9 9 0 1 0 9 9" />
  </Svg>
);

/* overview tiles */
export const BadgeCheck = (p: IconProps) => (
  <Svg {...p}>
    <D d="M12 3l2.2 1.7 2.8-.1.9 2.7 2.3 1.6-.9 2.7.9 2.7-2.3 1.6-.9 2.7-2.8-.1L12 21l-2.2-1.7-2.8.1-.9-2.7L3.8 15l.9-2.7-.9-2.7L6.1 8l.9-2.7 2.8.1z" />
    <path d="M8.6 12.2l2.4 2.4 4.4-4.8" />
  </Svg>
);
export const Clock = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity={0.14} />
    <path d="M12 7.5V12l3 2" />
  </Svg>
);
export const Send = (p: IconProps) => (
  <Svg {...p}>
    <D d="M20.5 3.5L3.5 10.2l6.3 2.5 2.5 6.3z" />
    <path d="M20.5 3.5L3.5 10.2l6.3 2.5 2.5 6.3zM9.8 12.7l4.4-4.4" />
  </Svg>
);
export const Globe2 = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity={0.14} />
    <path d="M3.5 12h17M12 3.5c2.6 2.5 3.6 5.4 3.6 8.5s-1 6-3.6 8.5c-2.6-2.5-3.6-5.4-3.6-8.5s1-6 3.6-8.5z" />
  </Svg>
);
