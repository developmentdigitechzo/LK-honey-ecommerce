import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';
import siteUrlCheck from './src/config/site-url-check.js';

// Image hosts next/image may fetch from (besides this site's own files and /uploads). Comma separated host names,
// optionally with a leading "*." wildcard for one sub-domain level, e.g. IMAGE_HOSTS=abc.supabase.co,cdn.example.com
// Default: none. Never use "**": it turns /_next/image into an open image proxy for anyone.
export function imageRemotePatterns(raw = process.env.IMAGE_HOSTS || '') {
  return String(raw)
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter((h) => /^(\*\.)?[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(h) && h !== '*' && !h.includes('..'))
    .map((hostname) => ({ protocol: 'https', hostname }));
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  // web-push is CommonJS with native crypto – load it from node_modules at runtime, not bundled
  serverExternalPackages: ['web-push'],
  // The JSON seed catalogue in src/data is read with fs at runtime (fallback when the products table is empty or no
  // database is set, and the category/settings defaults). File tracing cannot see dynamic fs paths, so include the
  // committed seed files explicitly; without this a Vercel function would not have them. Runtime data files (orders,
  // customers, kv) are git-ignored and are never part of a Vercel build.
  outputFileTracingIncludes: {
    '/**/*': ['./src/data/custom-products.json', './src/data/custom-categories.json', './src/data/store-settings.json'],
  },
  compress: true, // gzip for `next start` / server.js; behind nginx/Cloudflare/Vercel the edge compresses (brotli)
  poweredByHeader: false,
  images: {
    // Optimised images (resized, AVIF/WebP) are on by default. Set IMAGES_UNOPTIMIZED=1 to serve files as-is
    // (e.g. a host without the sharp/image optimiser, or when an external CDN already resizes).
    unoptimized: process.env.IMAGES_UNOPTIMIZED === '1',
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [360, 414, 640, 768, 1024, 1280, 1536],
    imageSizes: [64, 96, 128, 192, 256, 384],
    minimumCacheTTL: 60 * 60 * 24 * 30, // product photos rarely change: cache optimised copies for 30 days
    remotePatterns: imageRemotePatterns(),
  },
  async headers() {
    const security = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
      // REPORT-ONLY for now (nothing is blocked): browsers list violations in the console, so the policy can be tightened
      // and then enforced (rename the header to Content-Security-Policy) without breaking Razorpay checkout or the Meta pixel.
      { key: 'Content-Security-Policy-Report-Only', value: cspReportOnly },
    ];
    return [
      { source: '/:path*', headers: security },
      // Brand files in /public/brand are replaced by uploading a new file name, so a day of caching is safe.
      { source: '/brand/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
      // Scroll-story artwork (about 2 MB of WebP layers loaded with plain <img>). Without this Vercel serves public files
      // with max-age=0 (revalidated on every visit). Browsers keep them 7 days, the CDN a year (a Vercel deploy purges the
      // CDN anyway). When replacing a picture, prefer a new file name so returning visitors get it at once.
      ...['/images/hero/:path*', '/images/nuts/:path*', '/images/lk/:path*'].map((source) => ({
        source,
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, s-maxage=31536000, stale-while-revalidate=2592000' }],
      })),
    ];
  },
};

const cspReportOnly = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://checkout.razorpay.com https://connect.facebook.net",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com https://www.facebook.com https://connect.facebook.net",
  "frame-src https://api.razorpay.com https://checkout.razorpay.com https://www.google.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

export default (phase) => {
  // A production build without NEXT_PUBLIC_APP_URL would bake http://localhost:3000 into every canonical link,
  // Open Graph tag, JSON-LD block and the sitemap: fail the build (ALLOW_LOCALHOST_SITE_URL=1 to opt out).
  if (phase === PHASE_PRODUCTION_BUILD) {
    const problem = siteUrlCheck.siteUrlProblem({ ...process.env, NODE_ENV: 'production' });
    if (problem) throw new Error(problem);
  }
  return nextConfig;
};
