/** @type {import('next').NextConfig} */
const nextConfig = {
  // web-push is CommonJS with native crypto – load it from node_modules at runtime, not bundled
  serverExternalPackages: ['web-push'],
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
};

export default nextConfig;
