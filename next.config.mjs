/**
 * Content-Security-Policy (ENFORCING).
 *
 * Shipped in Report-Only mode first (PR #12); after confirming in a real
 * browser that every page/form/admin screen is clean, it is now enforced
 * with the same policy. To roll back, rename the header key below to
 * "Content-Security-Policy-Report-Only".
 *
 * Why 'unsafe-inline': Next.js 14 App Router emits inline bootstrap scripts
 * and the site uses inline style attributes; removing 'unsafe-inline' needs a
 * per-request nonce (middleware), which is a larger change than this fix.
 *
 * Origins that depend on env vars (Supabase, Sentry DSN) are derived at build
 * time from the same NEXT_PUBLIC_* variables the app reads at runtime.
 */
function originOf(value) {
  try {
    return value ? new URL(value).origin : "";
  } catch {
    return "";
  }
}

function buildContentSecurityPolicy() {
  const isDev = process.env.NODE_ENV !== "production";
  const supabase = originOf(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const supabaseWs = supabase ? supabase.replace(/^http/, "ws") : "";
  const sentry = originOf(process.env.NEXT_PUBLIC_SENTRY_DSN);

  const directives = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      ...(isDev ? ["'unsafe-eval'"] : []),
      // Consent-gated GA4, Meta Pixel and TikTok Pixel (components/analytics/consent-analytics.tsx)
      "https://www.googletagmanager.com",
      "https://connect.facebook.net",
      "https://analytics.tiktok.com",
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": [
      "'self'",
      "data:",
      "blob:",
      "https://www.google-analytics.com",
      "https://www.googletagmanager.com",
      "https://www.facebook.com",
      "https://analytics.tiktok.com",
    ],
    // next/font self-hosts Google Fonts at build time, so no font CDN needed.
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'", // forms (server actions), /api/*, Sentry tunnel (/monitoring)
      supabase,
      supabaseWs,
      sentry,
      "https://*.google-analytics.com",
      "https://*.analytics.google.com",
      "https://www.googletagmanager.com",
      "https://www.facebook.com",
      "https://connect.facebook.net",
      "https://analytics.tiktok.com",
    ].filter(Boolean),
    // Contact page Google Maps embed
    "frame-src": ["'self'", "https://www.google.com"],
    // Sentry Replay uses a blob: worker
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "media-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'self'"],
  };

  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
  },
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "brite-mj-tech.vercel.app" }],
        destination: "https://britemjtechnologies.com/:path*",
        permanent: true,
      },
      {
        source: "/products",
        destination: "/services",
        permanent: true,
      },
      {
        source: "/products/:path*",
        destination: "/services",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Content-Security-Policy",
            value: buildContentSecurityPolicy(),
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      {
        source: "/sitemap.xml",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, s-maxage=3600, must-revalidate",
          },
          { key: "Content-Type", value: "application/xml; charset=utf-8" },
        ],
      },
      {
        source: "/robots.txt",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, s-maxage=3600, must-revalidate",
          },
        ],
      },
      {
        source: "/images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/videos/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

// Keep Sentry out of local `next dev` — it adds thousands of modules and
// can make the first page compile take a minute+. Enable when a DSN is set
// in production/preview builds.
const sentryEnabled = Boolean(
  process.env.NEXT_PUBLIC_SENTRY_DSN || process.env.SENTRY_AUTH_TOKEN,
);

let exportedConfig = nextConfig;

if (sentryEnabled) {
  const { withSentryConfig } = await import("@sentry/nextjs");
  exportedConfig = withSentryConfig(nextConfig, {
    org: process.env.SENTRY_ORG,
    project: process.env.SENTRY_PROJECT,
    silent: !process.env.CI,
    widenClientFileUpload: true,
    tunnelRoute: "/monitoring",
    sourcemaps: {
      disable: !process.env.SENTRY_AUTH_TOKEN,
    },
    webpack: {
      treeshake: {
        removeDebugLogging: true,
      },
    },
  });
}

export default exportedConfig;
