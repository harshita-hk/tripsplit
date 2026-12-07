import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // lets a dev server use its own build dir so `next build` elsewhere cannot corrupt it
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default nextConfig;
