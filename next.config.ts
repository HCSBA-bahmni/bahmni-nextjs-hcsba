import type { NextConfig } from "next";
import { resolve } from "node:path";

const recetaEnabled = process.env.NEXT_PUBLIC_RECETA_ENABLED === "true" || process.env.NEXT_PUBLIC_RECETA_LAB === "true";
const recetaFallback = "./src/features/clinical/consultation/recetaUnavailable.ts";

const nextConfig: NextConfig = {
  basePath: "/bahmni",
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  transpilePackages: recetaEnabled ? ["@lopior2/snre-receta"] : [],
  turbopack: { root: process.cwd(), resolveAlias: recetaEnabled ? {} : {
    "@lopior2/snre-receta": recetaFallback,
    "@lopior2/snre-receta/next": recetaFallback,
  } },
  webpack(config) {
    if (!recetaEnabled) {
      const fallback = resolve(recetaFallback);
      config.resolve.alias["@lopior2/snre-receta$"] = fallback;
      config.resolve.alias["@lopior2/snre-receta/next$"] = fallback;
    }
    return config;
  },
  experimental: { externalDir: false },
  async redirects() {
    return [{ source: "/registration/reviews", destination: "/patient-management", permanent: false }];
  },
  async rewrites() {
    return recetaEnabled ? [{ source: "/api/receta-tfc", destination: "/receta-tfc-piloto.json" }] : [];
  },
  async headers() {
    return [{ source: "/(.*)", headers: [
      { key: "Referrer-Policy", value: "same-origin" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Permissions-Policy", value: "camera=(self), microphone=()" },
    ] }];
  },
};

export default nextConfig;
