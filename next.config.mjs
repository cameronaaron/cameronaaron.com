import { fileURLToPath } from 'node:url';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  output: 'export',
  // Stamps each exported page with its Content-Security-Policy as the last
  // step of `next build` itself. Cloudflare Pages runs `next build`, not the
  // package.json `build` script, so a step chained after it never ran there.
  adapterPath: fileURLToPath(
    new URL('./scripts/generate/generate-content-security-policy.mjs', import.meta.url),
  ),
  allowedDevOrigins: ['localhost', '127.0.0.1'],
  
  images: {
    unoptimized: true, // Required for static export
    formats: ['image/webp', 'image/avif'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 31536000, // 1 year cache for images
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
  
  experimental: {
    optimizeCss: true,
    optimizePackageImports: ['framer-motion', 'react', 'react-dom'],
  },
  
  // Turbopack configuration for Next.js 16+
  turbopack: {},
  
  // Production optimizations
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? {
      exclude: ['error', 'warn'],
    } : false,
    reactRemoveProperties: process.env.NODE_ENV === 'production',
  },

};

export default nextConfig;
