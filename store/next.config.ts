import type { NextConfig } from "next";

const config: NextConfig = {
  trailingSlash: true,
  poweredByHeader: false,
  // Payment proofs are up to 5 MB (core MAX_PROOF_BYTES); the limit counts multipart overhead too.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
};
export default config;
