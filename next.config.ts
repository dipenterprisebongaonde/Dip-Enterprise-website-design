import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["puppeteer-core"],
  // Allow Cloudflare / localtunnel preview hosts to load Turbopack chunks in dev.
  allowedDevOrigins: [
    "*.trycloudflare.com",
    "*.loca.lt",
    "*.localtunnel.me",
  ],
};

export default nextConfig;
