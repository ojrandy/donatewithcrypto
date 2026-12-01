import type { Metadata, Viewport } from "next";
import { Inter, Karla, Petrona, Plus_Jakarta_Sans } from "next/font/google";
import { site } from "@/lib/site";
import "./globals.css";

// Live site fonts (doc 03 §Typography): Petrona headings, Karla UI/body, Astra's Inter + Plus Jakarta Sans.
// Only the normal styles are loaded, as on live (italics are browser-synthesized there too).
const petrona = Petrona({ variable: "--font-petrona", subsets: ["latin"], weight: ["500", "600", "700"], style: ["normal"], display: "swap", adjustFontFallback: false });
const karla = Karla({ variable: "--font-karla", subsets: ["latin"], weight: ["400", "500", "600", "700"], style: ["normal"], display: "swap", adjustFontFallback: false });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], weight: ["400", "600"], display: "swap" });
const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], weight: ["600"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} — Donate Crypto to Vetted Causes Worldwide`,
    template: `%s | ${site.name}`,
  },
  description:
    "Give Bitcoin, Ethereum, USDT and six other coins directly to 280 vetted causes in 79 countries. No platform fee, every gift traceable on-chain. A program of Global Relief Group, a US 501(c)(3).",
  applicationName: site.name,
  openGraph: { type: "website", siteName: site.name, locale: "en_US" },
  twitter: { card: "summary_large_image" },
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#1B2340",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${petrona.variable} ${karla.variable} ${inter.variable} ${jakarta.variable}`}>
      {/* Browser extensions inject attributes on <body>; don't treat that as a hydration error. */}
      <body className="min-h-dvh flex flex-col" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
