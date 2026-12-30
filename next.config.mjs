/** @type {import('next').NextConfig} */
const isProduction = process.env.NODE_ENV === 'production';

/**
 * Security headers (SN-SEC-001 s9, SN-QG-001 s3.2: "Security headers present and verified").
 *
 * The policy allows only what the app actually loads: its own assets, YouTube's IFrame API and the
 * privacy-enhanced player (ADR-009), YouTube thumbnails and Supabase-hosted images. `frame-ancestors`
 * and `X-Frame-Options` block clickjacking of the gated player; `object-src 'none'` and
 * `base-uri 'self'` close the usual injection escape hatches. HSTS is production-only because
 * SN-ENV-001 enables it after the domain stabilises.
 *
 * Framing is also production-only: the development build is reviewed inside the editor's preview
 * panel, which is an iframe, so denying frames in development would block the app from rendering
 * where developers actually look at it. Production keeps `frame-ancestors 'none'` and
 * `X-Frame-Options: DENY` (SN-SEC-001 s9 clickjacking control).
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://www.youtube.com${isProduction ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://i.ytimg.com https://*.supabase.co",
  "media-src 'self' blob: https:",
  "font-src 'self' data:",
  "frame-src https://www.youtube.com https://www.youtube-nocookie.com",
  `connect-src 'self' https://www.youtube.com${isProduction ? '' : ' ws: wss:'}`,
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  ...(isProduction ? ["frame-ancestors 'none'", 'upgrade-insecure-requests'] : []),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  ...(isProduction ? [{ key: 'X-Frame-Options', value: 'DENY' }] : []),
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  ...(isProduction ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000' }] : []),
];

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // SN-MOB-001 §4: the shared package is TypeScript source used by the web and mobile apps.
  transpilePackages: ['@ednori/shared'],
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'i.ytimg.com' },
      { protocol: 'https', hostname: '*.supabase.co' },
    ],
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
