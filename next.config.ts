import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Match lib/constants.ts:MAX_FILE_SIZE_BYTES (10 MB).
      bodySizeLimit: "10mb",
    },
  },
  images: {
    // Allow next/image to optimize images fetched from Cloudflare R2 and
    // from the custom public base URL (if any). The hostname patterns are
    // matched against the URL the <Image src="..."> receives at runtime —
    // signed URLs keep the same host, so this stays stable.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.r2.cloudflarestorage.com",
      },
      {
        protocol: "https",
        hostname: "*.r2.dev",
      },
      {
        protocol: "https",
        hostname: "*.pub.r2.dev",
      },
    ],
  },
};

export default nextConfig;