// Public-site chrome: the ported live stylesheets + header, <main>, footer and scroll-to-top.
// Used by app/(site)/layout.tsx and by app/not-found.tsx (unmatched URLs render outside the (site)
// layout, so the 404 brings the same chrome itself; T-036, D-20).
import type { ReactNode } from "react";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { ScrollTop } from "@/components/scroll-top";
// Ported live stylesheets (D-02, T-011), in live source order: Astra theme → dc-* blocks → our fixes.
import "@/styles/dc/astra.css";
import "@/styles/dc/wp-layout.css"; // WP block-layout rules (global-styles), used by imported page bodies
import "@/styles/dc/base.css";
import "@/styles/dc/header.css"; // live <style id="7">
import "@/styles/dc/dcx.css"; // live <style id="dcx-cards-css">
import "@/styles/dc/home.css"; // live <style id="10">
import "@/styles/dc/dccc.css"; // live <style id="11">
import "@/styles/dc/footer.css"; // live <style id="12">
import "@/styles/dc/overrides.css";

export function SiteChrome({ children }: { children: ReactNode }) {
  return (
    <>
      <a className="skip-link screen-reader-text" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
      <ScrollTop />
    </>
  );
}
