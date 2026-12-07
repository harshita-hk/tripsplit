import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // lets a dev server use its own build dir so `next build` elsewhere cannot corrupt it
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Keep metadata in <head> for every user agent. By default Next streams it into <body> on
  // dynamic routes (/t/…, /join/…), where browsers ignore <link rel="manifest">, so no install.
  htmlLimitedBots: /.*/,
};

export default nextConfig;
