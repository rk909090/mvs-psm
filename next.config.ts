import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // mysql2 is loaded only when DATABASE_URL points to MySQL; keep it as a runtime dependency
  serverExternalPackages: ["mysql2"],
  poweredByHeader: false,
  async redirects() {
    return [{ source: "/", destination: "/admin", permanent: false }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
