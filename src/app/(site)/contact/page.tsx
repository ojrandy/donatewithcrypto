import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock, Mail, MapPin } from "lucide-react";
import { ContactForm } from "@/components/forms";
import { PageHero } from "@/components/ui";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Questions about a donation, a cause or DonateCrypto itself? Email support@donatecrypto.co or send us a message — we reply within 1–2 business days.",
  alternates: { canonical: "/contact/" },
};

export default function ContactPage() {
  return (
    <>
      <PageHero
        eyebrow="Get in touch"
        title="Contact us"
        lede="Questions about a donation, a cause, or DonateCrypto itself — we read every message. Reach us directly below, or send the form and it'll land straight in our inbox."
        crumbs={[{ href: "/contact/", label: "Contact" }]}
      />
      <div className="container-x grid gap-10 py-12 sm:py-16 lg:grid-cols-[360px_1fr]">
        <aside className="space-y-4">
          <div className="card p-6">
            <Mail className="text-amber-deep" size={22} />
            <h2 className="mt-3 font-bold text-ink">Email</h2>
            <a href={`mailto:${site.email}`} className="link mt-1 block">
              {site.email}
            </a>
            <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-muted">
              <Clock size={15} /> We typically reply within 1–2 business days.
            </p>
          </div>
          <div className="card p-6">
            <MapPin className="text-amber-deep" size={22} />
            <h2 className="mt-3 font-bold text-ink">Mailing address</h2>
            <address className="mt-1 not-italic leading-relaxed text-ink-2">
              {site.org.legalName}
              <br />
              {site.org.street}
              <br />
              {site.org.city}, {site.org.region} {site.org.postalCode}
              <br />
              United States
            </address>
          </div>
          <div className="card p-6">
            <h2 className="font-bold text-ink">Looking for something specific?</h2>
            <ul className="mt-3 space-y-2">
              {[
                ["/faq/", "Frequently asked questions"],
                ["/track/", "Track a donation"],
                ["/how-we-vet-causes/", "How we vet causes"],
                ["/for-nonprofits/", "Apply to list your cause"],
                ["/about/", "About DonateCrypto"],
              ].map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="link inline-flex items-center gap-1.5">
                    {label} <ArrowRight size={15} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>
        <section className="card p-6 sm:p-10" aria-labelledby="form-title">
          <h2 id="form-title" className="display text-3xl text-ink">
            Send us a message
          </h2>
          <p className="mt-2 mb-8 text-ink-2">
            Fill this in and it goes straight to our support inbox. Donations, wallets, tax receipts, and how causes get
            vetted — most questions are already answered in the{" "}
            <Link href="/faq/" className="link">
              FAQ
            </Link>
            .
          </p>
          <ContactForm />
        </section>
      </div>
    </>
  );
}
