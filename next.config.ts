import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Match lib/constants.ts:MAX_FILE_SIZE_BYTES (10 MB).
      bodySizeLimit: "10mb",
    },
  },
  // `fluent-ffmpeg` y `ffmpeg-static` deben quedar fuera del bundling
  // de Next.js: el binario estático es un archivo nativo con permisos
  // de ejecución que no debe ser procesado por el compilador. Al
  // declararlos acá Next.js los deja tal cual vienen en `node_modules`.
  serverExternalPackages: ["fluent-ffmpeg", "ffmpeg-static"],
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