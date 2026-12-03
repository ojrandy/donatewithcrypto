// Live footer (P-03): markup and class names copied from footer.dcf-root on donatecrypto.co (old live site);
// styles in src/styles/dc/footer.css.
import Link from "next/link";
import { FooterClient } from "./footer-client";
import { NewsletterForm } from "./newsletter-form";
import { accountLink, donateHref, navCategories, navGuides } from "@/lib/nav";
import { legalNav, site } from "@/lib/site";

/** The footer lists categories in sentence case ("Health & medical aid"). */
const sentence = (s: string) => s.replace(/(\s)(\S+)/g, (_, sp: string, w: string) => sp + w.toLowerCase());

const guideGroups = [
  { title: "Start here", links: [{ href: "/guides/", label: "All guides" }, ...navGuides.startHere] },
  { title: "Coin by coin", links: navGuides.coins },
  { title: "From your app", links: navGuides.apps },
  { title: "Help", links: navGuides.help },
  { title: "Tax & safety", links: navGuides.tax },
];

const giveLinks = [
  { href: donateHref, label: "Donate now" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#why-crypto", label: "Why donate crypto" },
  { href: "/faq/", label: "FAQ" },
];

const aboutLinks = [
  { href: "/about/", label: "About us" },
  { href: "/impact/", label: "Impact & annual report" },
  { href: "/how-we-vet-causes/", label: "How we vet causes" },
  { href: "/guides/what-happens-to-your-donation/", label: "What happens to your donation" },
  { href: "/editorial-policy/", label: "Editorial policy" },
  { href: "/for-nonprofits/", label: "For nonprofits" },
  { href: "/contact/", label: "Contact us" },
];

const li = (l: { href: string; label: string }, id?: string) => (
  <li key={l.href}>
    <Link href={l.href} id={id}>
      {l.label}
    </Link>
  </li>
);

export function Footer() {
  return (
    <footer className="dcf-root">
      <div className="dcf-wrap">
        <div className="dcf-top">
          <div>
            <div className="dcf-brand">
              <span className="dcf-lg dcf-main-logo" role="img" aria-label="DonatewithCrypto" />
            </div>
            <p className="dcf-tagline">
              Give crypto to vetted causes worldwide — no platform fee, and every gift is recorded against the cause you chose.
            </p>
          </div>
          <nav className="dcf-col dcf-causes" aria-label="Causes">
            <details className="dcf-acc" open suppressHydrationWarning>
              <summary>Causes</summary>
              <p className="dcf-causes-top">
                <Link href="/causes/">All causes</Link>
                <span className="dcf-dot" aria-hidden="true">
                  {" · "}
                </span>
                <Link href="/donate-by-country/">Donate by country</Link>
              </p>
              <ul>{navCategories.map((c) => li({ href: c.href, label: sentence(c.label) }))}</ul>
            </details>
          </nav>
          <nav className="dcf-col dcf-guides" aria-label="Guides">
            <details className="dcf-acc" open suppressHydrationWarning>
              <summary>Guides</summary>
              <div className="dcf-groups">
                {guideGroups.map((g) => (
                  <div className="dcf-group" key={g.title}>
                    <p className="dcf-sub">{g.title}</p>
                    <ul>{g.links.map((l) => li(l))}</ul>
                  </div>
                ))}
              </div>
            </details>
          </nav>
          <nav className="dcf-col" aria-label="Give">
            <details className="dcf-acc" open suppressHydrationWarning>
              <summary>Give</summary>
              <ul>
                {giveLinks.map((l) => li(l))}
                {li(accountLink, "dcfAccountLink")}
              </ul>
            </details>
          </nav>
          <nav className="dcf-col" aria-label="About">
            <details className="dcf-acc" open suppressHydrationWarning>
              <summary>About</summary>
              <ul>{aboutLinks.map((l) => li(l))}</ul>
            </details>
          </nav>
        </div>
        {/* As live: close the accordions on phones before first paint, not after hydration
            (otherwise the footer renders ~2,900px taller for a moment at ≤780px). FooterClient
            keeps them in sync when the viewport crosses 780px. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){if(!window.matchMedia('(max-width: 780px)').matches)return;document.querySelectorAll('.dcf-acc').forEach(function(d){d.removeAttribute('open')})})();",
          }}
        />

        <div className="dcf-newsletter">
          <div>
            <h3>Get updates on causes and impact</h3>
            <p>Occasional emails about new causes and where donations have gone. No spam.</p>
          </div>
          <NewsletterForm />
        </div>

        <div className="dcf-trust-row">
          <span className="dcf-trust-badge">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#9FA6C4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="4" y="11" width="16" height="9" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>{" "}
            SSL Secured
          </span>
          <span className="dcf-trust-badge">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#9FA6C4" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 6 9 17l-5-5" />
            </svg>{" "}
            Registered 501(c)(3) Nonprofit <em>(EIN {site.org.ein})</em>
          </span>
          <span className="dcf-trust-badge">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#9FA6C4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="19" y1="5" x2="5" y2="19" />
              <circle cx="6.5" cy="6.5" r="2.5" />
              <circle cx="17.5" cy="17.5" r="2.5" />
            </svg>{" "}
            0% Platform Fee
          </span>
        </div>

        <div className="dcf-program-of">
          <span>A program of Global Relief Group</span>
          <div className="dcf-program-logos">
            {/* eslint-disable-next-line @next/next/no-img-element -- sized by the live .dcf-grg-logo rule (max-height 46px, auto width) */}
            <img src="/brand/grg-logo-footer.png" alt="Global Relief Group" width={92} height={92} className="dcf-grg-logo" />
            <span className="dcf-program-plus" aria-hidden="true">
              +
            </span>
            <span className="dcf-lg dcf-dc-logo" role="img" aria-label="DonatewithCrypto" />
          </div>
        </div>

        <div className="dcf-bottom">
          <span className="dcf-copy">
            © <span id="dcfYear" /> Global Relief Group (dba DonatewithCrypto), a 501(c)(3) nonprofit organization. EIN {site.org.ein}. All
            rights reserved.
          </span>
          <nav className="dcf-legal" aria-label="Legal">
            {legalNav.map((l) => (
              <Link key={l.href} href={l.href}>
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
        <p className="dcf-risk">
          Cryptocurrency donations are irreversible once confirmed on the blockchain. DonatewithCrypto does not provide tax or legal
          advice — consult a qualified advisor to understand how a crypto donation applies to your specific situation.
        </p>
      </div>
      <FooterClient />
    </footer>
  );
}
