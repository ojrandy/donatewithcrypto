import type { NextConfig } from "next";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Read as a file, not `import ... .json`: Node 22+ refuses extensionless JSON imports without an import attribute,
// and this config is loaded by Node itself (cPanel runs Node 26).
const aliases = JSON.parse(readFileSync(join(process.cwd(), "content/aliases.json"), "utf8")) as Record<string, string>;

/**
 * URL parity with the old WordPress site. Every public URL keeps its trailing slash,
 * and every old URL pattern 301s to its new home so search rankings carry over.
 */
const causeAliasRedirects = Object.entries(aliases).flatMap(([from, to]) => [
  { source: `/cause/${from}/`, destination: `/cause/${to}/`, permanent: true },
]);

// Production domain: donatewithcrypto.co (D-24). www is redirected to the apex; the site URL itself comes from
// NEXT_PUBLIC_SITE_URL (src/lib/site.ts), so canonical links, sitemap, robots and JSON-LD follow it.
const siteHost = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://donatewithcrypto.co").hostname;

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  trailingSlash: true,
  poweredByHeader: false,
  // Parity QA opens the dev site as 127.0.0.1 (Chrome zoom is per-host, and localhost is zoomed on this machine). D-10.
  allowedDevOrigins: ["127.0.0.1"],
  serverExternalPackages: ["@electric-sql/pglite"],
  // The embedded dev database (PGlite) allows one process at a time; real Postgres builds in parallel.
  // Screenshots are up to 5 MB (src/lib/proofs.ts); Server Actions default to 1 MB and the limit counts multipart overhead.
  experimental: { serverActions: { bodySizeLimit: "6mb" }, ...(process.env.DATABASE_URL ? {} : { cpus: 1 }) },
  outputFileTracingIncludes: {
    "/**": ["./content/**/*.json"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      ...(siteHost === "localhost" || /^\d/.test(siteHost) || siteHost.startsWith("www.")
        ? []
        : [
            { source: "/", has: [{ type: "host" as const, value: `www.${siteHost}` }], destination: `https://${siteHost}/`, permanent: true },
            // Keep the trailing slash so the redirect is one hop, not two.
            { source: "/:path+", has: [{ type: "host" as const, value: `www.${siteHost}` }], destination: `https://${siteHost}/:path+/`, permanent: true },
          ]),
      // /cause/?id=slug  →  /cause/slug/
      {
        source: "/cause/",
        has: [{ type: "query", key: "id", value: "(?<id>[a-z0-9-]+)" }],
        destination: "/cause/:id/",
        permanent: true,
      },
      // /?cause=slug  →  /donate/?cause=slug
      {
        source: "/",
        has: [{ type: "query", key: "cause", value: "(?<cause>[a-z0-9-]+)" }],
        destination: "/donate/?cause=:cause",
        permanent: true,
      },
      // Dated WordPress country posts  →  /donate-by-country/<slug>/
      {
        source: "/:year(\\d{4})/:month(\\d{2})/:day(\\d{2})/:slug/",
        destination: "/donate-by-country/:slug/",
        permanent: true,
      },
      { source: "/my-donations/", destination: "/track/", permanent: true },
      { source: "/wp-admin/:path*", destination: "/admin/", permanent: false },
      { source: "/wp-login.php", destination: "/admin/", permanent: false },
      { source: "/feed/", destination: "/guides/", permanent: true },
      // T-003 route inventory gaps (WordPress archives + Yoast sitemaps)
      { source: "/cause/", destination: "/causes/", permanent: true },
      { source: "/category/donate-by-country/", destination: "/donate-by-country/", permanent: true },
      { source: "/category/:slug/", destination: "/", permanent: true },
      { source: "/author/:slug/", destination: "/about/", permanent: true },
      { source: "/sitemap_index.xml", destination: "/sitemap.xml", permanent: true },
      { source: "/:type(page|post|category|author)-sitemap.xml", destination: "/sitemap.xml", permanent: true },
      ...causeAliasRedirects,
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Dev only: SAMEORIGIN lets the parity QA load pages into a 390px same-origin iframe (D-10).
          { key: "X-Frame-Options", value: process.env.NODE_ENV === "production" ? "DENY" : "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
    ];
  },
};

export default nextConfig;
