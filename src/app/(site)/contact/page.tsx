// Contact (P-32, T-035): live's Elementor page (.dcy-root); the form submits to submitContact (F-03)
// through ContactBehavior, which ports live's script (D-19).
import "@/styles/dc/el-contact.css";
import type { Metadata } from "next";
import { liveMetadata } from "@/lib/seo";
import { notFound } from "next/navigation";
import { getPage } from "@/lib/content";
import { ElPage } from "@/components/el/el-page";
import { ContactBehavior } from "@/components/el/el-behaviors";
import { JsonLd } from "@/components/ui";
import { site } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  return liveMetadata("/contact/", {
    title: "Contact Us",
    description:
      "Questions about a donation, a cause or DonatewithCrypto itself? Email info@donatewithcrypto.co or send us a message — we reply within 1–2 business days.",
    alternates: { canonical: "/contact/" },
  });
}

export default async function ContactPage() {
  const page = await getPage("page", "contact");
  if (!page?.el) notFound();
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ContactPage",
          name: "Contact DonatewithCrypto",
          url: `${site.url}/contact/`,
          about: { "@id": `${site.url}/#organization` },
        }}
      />
      <ElPage slug="contact" el={page.el}>
        <ContactBehavior />
      </ElPage>
    </>
  );
}
