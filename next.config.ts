import type { NextConfig } from "next";
// Imported for its side effect: fails `next dev` and `next build` early when env vars are missing.
import "./src/env";

const nextConfig: NextConfig = {
  // The signed-in pages moved from /dashboard to /chat; keep old links and bookmarks working.
  async redirects() {
    return [
      { source: "/dashboard", destination: "/chat", permanent: true },
      { source: "/dashboard/chat/:id", destination: "/chat/:id", permanent: true },
    ];
  },
};

export default nextConfig;
