"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Coins, HeartHandshake, Inbox, LayoutDashboard, Mail, Settings, Wallet, FileText } from "lucide-react";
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
      <ul className="flex gap-1 overflow-x-auto lg:flex-col">
        {items.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? path === href || path === href.slice(0, -1) : path.startsWith(href.slice(0, -1));
          const badge = badges?.[href];
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium transition",
                  active ? "bg-white/12 text-white" : "text-white/65 hover:bg-white/6 hover:text-white",
                )}
              >
                <Icon size={18} />
                <span className="flex-1">{label}</span>
                {!!badge && <span className="rounded-full bg-amber px-2 py-0.5 text-xs font-bold text-ink">{badge}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
