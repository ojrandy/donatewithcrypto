// URLs that match no route render here, inside the root layout only, so the public chrome (header,
// footer, site CSS) comes along via SiteChrome (T-036, D-20).
import type { Metadata } from "next";
import { SiteChrome } from "@/components/site-chrome";
import { NotFound404 } from "@/components/not-found-404";

// Live's 404 <title> (Yoast), absolute because live uses " - " here (T-042).
export const metadata: Metadata = { title: { absolute: "Page not found - DonatewithCrypto" } };

export default function NotFound() {
  return (
    <SiteChrome>
      <NotFound404 />
    </SiteChrome>
  );
}
