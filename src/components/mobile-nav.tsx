"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { mainNav } from "@/lib/site";

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [seenPath, setSeenPath] = useState(pathname);
  // Close the menu after navigating (adjust state during render, not in an effect).
  if (pathname !== seenPath) {
    setSeenPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((v) => !v)}
        className="grid h-11 w-11 place-items-center rounded-full border border-line bg-white text-ink"
      >
        {open ? <X size={20} /> : <Menu size={20} />}
      </button>
      {open && (
        <div id="mobile-menu" className="fixed inset-x-0 top-[72px] bottom-0 z-40 overflow-y-auto bg-paper">
          <nav aria-label="Mobile" className="container-x py-6">
            <ul className="divide-y divide-line border-y border-line">
              {[...mainNav, { href: "/track/", label: "Track a donation" }, { href: "/contact/", label: "Contact" }].map(
                (item) => (
                  <li key={item.href}>
                    <Link href={item.href} className="block py-4 text-lg font-medium text-ink">
                      {item.label}
                    </Link>
                  </li>
                ),
              )}
            </ul>
            <Link href="/donate/" className="btn btn-primary mt-6 w-full py-4 text-base">
              Donate now
            </Link>
          </nav>
        </div>
      )}
    </div>
  );
}
