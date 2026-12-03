import type { NextConfig } from "next";

// Diisi "/masjidku" hanya saat build untuk GitHub Pages (lihat npm run build:pages).
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  // Situs statis: GitHub Pages hanya melayani file, tanpa server.
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  ...(basePath ? { basePath } : {}),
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
