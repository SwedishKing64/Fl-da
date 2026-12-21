import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The build a page was opened with, so it can tell when the site has moved on. See UpdateBanner.
  env: { NEXT_PUBLIC_BUILD: process.env.VERCEL_GIT_COMMIT_SHA || "dev" },
  // exceljs is loaded by Node at run time rather than bundled: its unzipper (pinned past a
  // zip-slip advisory, see package.json overrides) has an optional require of the S3 client, which
  // the bundler cannot resolve and nothing here calls. The standalone trace still copies it.
  serverExternalPackages: ["exceljs"],
  // The desktop app runs the server as a folder of its own (see scripts/desktop-build.mjs).
  ...(process.env.FLODA_DESKTOP_BUILD ? { output: "standalone" as const } : {}),
  // Ship the SQLite template used when no database is configured (see scripts/vercel-build.mjs),
  // and Prisma's engine, which the tracer does not always follow.
  outputFileTracingIncludes: { "/*": ["prisma/template.db", "node_modules/.prisma/client/*.node", "node_modules/.prisma/client/schema.prisma"] },
  experimental: {
    serverActions: {
      /**
       * An instruction sheet is sent to the server to be read — a PDF, or a photo of a printed
       * page, which is routinely two or three megabytes. Server Actions cap the request body at
       * 1MB by default, and base64 adds a third again on top, so anything but a small text file
       * would have been rejected.
       *
       * This is only for that sheet. The catalogue exports on the same page are far bigger and
       * never travel: they are read, changed and saved in the browser.
       */
      bodySizeLimit: "12mb",
    },
  },
  /**
   * What every answer carries (2026-12-20). The policy lets the app's own scripts and styles run
   * (Next.js and Tailwind inline both), pictures come from anywhere a brand hosts them, and
   * nothing frames the app. HSTS only means anything over https, so a desktop copy on
   * 127.0.0.1 ignores it. Stripe's checkout is a redirect, not a frame, so it needs no entry.
   */
  async headers() {
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https: http:",
      "font-src 'self' data:",
      "connect-src 'self' https: blob:",
      "media-src 'self' blob: data:",
      "worker-src 'self' blob:",
      "frame-src https://js.stripe.com https://checkout.stripe.com",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self' https://checkout.stripe.com https://billing.stripe.com https://*.myshopify.com https://accounts.shopify.com",
      "object-src 'none'",
    ].join("; ");
    const headers = [
      { key: "Content-Security-Policy", value: csp },
      { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(self \"https://checkout.stripe.com\")" },
      { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    ];
    return [{ source: "/(.*)", headers }];
  },
  async redirects() {
    // The importer used to live under /catalog; keep old links working.
    return [
      { source: "/catalog", destination: "/", permanent: true },
      { source: "/catalog/:path*", destination: "/:path*", permanent: true },
    ];
  },
};

export default nextConfig;
