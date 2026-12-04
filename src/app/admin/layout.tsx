import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s · DonatewithCrypto Dashboard" },
  robots: { index: false, follow: false },
};

// Every dashboard route reads the session cookie; let them render per request.
export const instant = false;

export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return <div className="adm adm-bg min-h-dvh">{children}</div>;
}
