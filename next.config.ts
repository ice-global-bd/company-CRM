import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Earlier addresses: students and work clients are now categories under Clients.
  async redirects() {
    return [
      { source: "/students", destination: "/clients", permanent: false },
      { source: "/work-clients", destination: "/clients", permanent: false },
      { source: "/applications/:id", destination: "/applications", permanent: false },
    ];
  },
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
