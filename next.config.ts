import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // mysql2 is loaded only when DATABASE_URL points to MySQL; keep it as a runtime dependency
  serverExternalPackages: ["mysql2"],
  poweredByHeader: false,
  // imports upload Excel/CSV files of up to 5 MB through a Server Action (default limit is 1 MB)
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  async redirects() {
    return [{ source: "/", destination: "/admin", permanent: false }];
  },
};

export default nextConfig;
