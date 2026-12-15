import type { NextConfig } from "next";
// Imported for its side effect: fails `next dev` and `next build` early when env vars are missing.
import "./src/env";

const nextConfig: NextConfig = {
  /* config options here */
};

export default nextConfig;
