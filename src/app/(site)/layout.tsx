import { JsonLd } from "@/components/ui";
import { SiteChrome } from "@/components/site-chrome";
import { site } from "@/lib/site";

const orgLd = {
  "@context": "https://schema.org",
  "@type": ["Organization", "NGO"],
  "@id": `${site.url}/#organization`,
  name: site.name,
  alternateName: [site.org.legalName, "Donate With Crypto", "DonateCrypto"],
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
      <SiteChrome>{children}</SiteChrome>
    </>
  );
}
