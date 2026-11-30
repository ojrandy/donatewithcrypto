import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { JsonLd } from "@/components/ui";
import { site } from "@/lib/site";
// Ported live stylesheets (D-02, T-011), in live source order: Astra theme → dc-* blocks → our fixes.
import "@/styles/dc/astra.css";
import "@/styles/dc/base.css";
import "@/styles/dc/header.css";
import "@/styles/dc/footer.css";
import "@/styles/dc/home.css";
import "@/styles/dc/dcx.css";
import "@/styles/dc/dccc.css";
import "@/styles/dc/overrides.css";

const orgLd = {
  "@context": "https://schema.org",
  "@type": ["Organization", "NGO"],
  "@id": `${site.url}/#organization`,
  name: site.name,
  alternateName: [site.org.legalName, "Donate Crypto"],
  legalName: site.org.legalName,
  url: `${site.url}/`,
  logo: `${site.url}/icon.svg`,
  email: site.email,
  taxID: site.org.ein,
  nonprofitStatus: "Nonprofit501c3",
  foundingDate: String(site.org.founded),
  slogan: site.slogan,
  address: {
    "@type": "PostalAddress",
    streetAddress: site.org.street,
    addressLocality: site.org.city,
    addressRegion: site.org.region,
    postalCode: site.org.postalCode,
    addressCountry: site.org.country,
  },
  contactPoint: {
    "@type": "ContactPoint",
    contactType: "customer support",
    email: site.email,
    url: `${site.url}/contact/`,
  },
  publishingPrinciples: `${site.url}/how-we-vet-causes/`,
};

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <JsonLd data={orgLd} />
      <a className="skip-link screen-reader-text" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
    </>
  );
}
