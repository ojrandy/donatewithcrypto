import Link from "next/link";
import { Logo } from "./logo";
import { MobileNav } from "./mobile-nav";
import { mainNav } from "@/lib/site";

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/85 backdrop-blur-md supports-[backdrop-filter]:bg-paper/75">
      <a href="#main" className="sr-only-focusable absolute left-4 top-3 z-50 rounded-md bg-navy px-3 py-2 text-sm text-white">
        Skip to content
      </a>
      <div className="container-x flex h-[72px] items-center justify-between gap-6">
        <Link href="/" aria-label="DonateCrypto home" className="shrink-0">
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {mainNav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="rounded-full px-3.5 py-2 text-[0.94rem] font-medium text-ink-2 transition hover:bg-cream hover:text-ink"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/track/" className="hidden rounded-full px-3.5 py-2 text-[0.94rem] font-medium text-ink-2 hover:text-ink md:inline-flex">
            Track a donation
          </Link>
          <Link href="/donate/" className="btn btn-primary hidden sm:inline-flex">
            Donate now
          </Link>
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
