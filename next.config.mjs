/** @type {import('next').NextConfig} */
const nextConfig = {
  // web-push is CommonJS with native crypto – load it from node_modules at runtime, not bundled
  serverExternalPackages: ['web-push'],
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
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  async headers() {
    const security = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
    ];
    return [
      { source: '/:path*', headers: security },
      // Brand files in /public/brand are replaced by uploading a new file name, so a day of caching is safe.
      { source: '/brand/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
    ];
  },
};

export default nextConfig;
