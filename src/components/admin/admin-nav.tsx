"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Coins, HeartHandshake, Inbox, LayoutDashboard, Mail, Settings, Wallet, FileText } from "@/components/admin/icons";
import { cx } from "@/lib/format";

const items = [
  { href: "/admin/", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/donations/", label: "Donations", icon: Coins },
  { href: "/admin/causes/", label: "Causes", icon: HeartHandshake },
  { href: "/admin/wallets/", label: "Wallets", icon: Wallet },
  { href: "/admin/applications/", label: "Applications", icon: FileText },
  { href: "/admin/messages/", label: "Messages", icon: Inbox },
  { href: "/admin/subscribers/", label: "Subscribers", icon: Mail },
  { href: "/admin/settings/", label: "Settings", icon: Settings },
];

export function AdminNav({ badges }: { badges?: Record<string, number> }) {
  const path = usePathname();
  return (
    <nav aria-label="Dashboard">
      <ul className="no-scrollbar flex gap-1.5 overflow-x-auto py-2 pr-3 lg:flex-col lg:gap-2 lg:overflow-visible lg:py-0 lg:pr-0">
        {items.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? path === href || path === href.slice(0, -1) : path.startsWith(href.slice(0, -1));
          const badge = badges?.[href];
          return (
            <li key={href} className="group relative shrink-0">
              <Link
                href={href}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "relative grid h-11 w-11 place-items-center rounded-xl transition",
                  active ? "bg-[image:var(--grad-amber)] text-navy shadow-[0_10px_20px_-10px_rgb(232_163_61_/_0.9)]" : "text-white/55 hover:bg-white/10 hover:text-white",
                )}
              >
                <Icon size={20} strokeWidth={active ? 2.2 : 1.8} />
                {!!badge && (
                  <span className="absolute -right-1 -top-1 grid min-w-[18px] place-items-center rounded-full bg-clay px-1 text-[10px] font-bold leading-[18px] text-white ring-2 ring-navy">
                    {badge}
                  </span>
                )}
              </Link>
              <span className="pointer-events-none absolute left-14 top-1/2 z-20 hidden -translate-y-1/2 whitespace-nowrap rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-navy opacity-0 shadow-lg transition group-hover:opacity-100 lg:block">
                {label}
              </span>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
