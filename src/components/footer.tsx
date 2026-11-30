import Image from "next/image";
import Link from "next/link";
import { Lock, ShieldCheck } from "lucide-react";
import { Logo } from "./logo";
import { NewsletterForm } from "./newsletter-form";
import { footerNav, legalNav, site } from "@/lib/site";

export function Footer() {
  return (
    <footer className="mt-auto bg-navy text-white/75">
      <div className="container-x grid gap-12 py-16 lg:grid-cols-[1.3fr_2fr]">
        <div className="max-w-md">
          <Logo light />
          <p className="mt-4 text-[0.95rem] leading-relaxed">
            {site.tagline} No platform fee, every confirmed gift traceable on-chain, and every cause reviewed before it’s
            listed.
          </p>
          <div className="mt-8">
            <p className="mb-3 text-sm font-semibold text-white">Get updates on new causes and impact reports</p>
            <NewsletterForm />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {footerNav.map((col) => (
            <div key={col.title}>
              <p className="text-sm font-semibold text-white">{col.title}</p>
              <ul className="mt-4 space-y-2.5 text-[0.94rem]">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="transition hover:text-amber-2">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-x flex flex-col gap-6 py-8 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <Image
              src="/brand/grg-logo.png"
              alt="Global Relief Group"
              width={56}
              height={56}
              className="rounded-xl bg-white p-1"
            />
            <p className="text-sm leading-relaxed">
              A program of <span className="font-semibold text-white">{site.org.legalName}</span>, a US{" "}
              {site.org.status} · EIN {site.org.ein}
              <br />
              {site.org.street}, {site.org.city}, {site.org.region} {site.org.postalCode} ·{" "}
              <a href={`mailto:${site.email}`} className="hover:text-amber-2">
                {site.email}
              </a>
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5">
              <Lock size={13} /> SSL secured
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5">
              <ShieldCheck size={13} /> Registered 501(c)(3) nonprofit
            </span>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-x flex flex-col gap-4 py-6 text-xs leading-relaxed text-white/55 md:flex-row md:items-center md:justify-between">
          <p className="max-w-2xl">
            Crypto donations are irreversible once confirmed on-chain. DonateCrypto does not give tax or legal advice —
            please consult a qualified advisor for your situation.
          </p>
          <nav aria-label="Legal">
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              {legalNav.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-white">
                    {l.label}
                  </Link>
                </li>
              ))}
              <li>© {site.org.legalName}</li>
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
