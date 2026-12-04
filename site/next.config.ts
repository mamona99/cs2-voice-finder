import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export: Caddy (or any file server) serves out/ directly, no Node process needed
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
