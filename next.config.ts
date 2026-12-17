import type { NextConfig } from "next";

// Cabeçalhos de segurança básicos. Sem CSP completa de propósito: o Next injeta scripts inline e uma CSP restritiva quebraria o site.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" }, // ninguém embute o site em outra página (clickjacking)
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
