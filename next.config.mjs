/** @type {import('next').NextConfig} */

// Derive the Supabase host from the env var so staging/prod/local all get
// correct CSP and image-optimizer entries without hand-editing this file.
// Falls back to the wildcard `*.supabase.co` host pattern in img-src so a
// missing env var doesn't take down product imagery.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
let supabaseHost = "";
try {
  if (supabaseUrl) supabaseHost = new URL(supabaseUrl).host;
} catch {
  supabaseHost = "";
}

const supabaseImgSrc = supabaseHost
  ? `https://${supabaseHost}`
  : "https://*.supabase.co";

const nextConfig = {
  images: {
    // Project-specific Supabase storage host (when configured) plus the
    // wildcard pattern so previews of other projects also resolve. Unsplash
    // hosts power the marketplace fallback imagery.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "plus.unsplash.com",
        pathname: "/**",
      },
    ],
  },

  // Production security headers
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              // NOTE: 'unsafe-eval' is required by Razorpay checkout.js (dynamic script evaluation).
              //       'unsafe-inline' is required by Next.js dev mode and Razorpay inline styles.
              //       TODO: switch to nonce-based CSP and drop 'unsafe-eval' once Razorpay
              //       ships an SRI-friendly checkout build (track at lucide-icons issue tracker).
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://checkout.razorpay.com https://api.razorpay.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' https://fonts.gstatic.com",
              `img-src 'self' data: blob: ${supabaseImgSrc} https://images.unsplash.com https://plus.unsplash.com`,
              "connect-src 'self' https://*.supabase.co https://api.razorpay.com wss://*.supabase.co https://*.upstash.io",
              "frame-src https://api.razorpay.com https://checkout.razorpay.com",
              "frame-ancestors 'none'",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
