import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    staleTimes: {
      dynamic: 60, // Simpan halaman dinamis di memori browser selama 60 detik
      static: 180,
    },
  },
};

export default nextConfig;
