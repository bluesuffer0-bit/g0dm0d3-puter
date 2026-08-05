/** @type {import('next').NextConfig} */
const isDev = process.env.NODE_ENV === 'development'

const nextConfig = {
  reactStrictMode: true,
  // Enable static export for GitHub Pages
  output: 'export',
  // Disable image optimization for static export
  images: {
    unoptimized: true,
  },
  // Base path for GitHub Pages (update this to your repo name if needed)
  // basePath: '/g0dm0d3',
  // Trailing slash for GitHub Pages compatibility
  trailingSlash: true,
  // Allow the preview host to reach the dev server
  allowedDevOrigins: ['.monkeycode-ai.live'],
  // Dev-only reverse proxy: forward /v1 API requests to the self-hosted
  // backend (api/server.ts). Static export build does not use rewrites.
  async rewrites() {
    if (!isDev) return []
    return [
      {
        source: '/v1/:path*',
        destination: 'http://localhost:7860/v1/:path*',
      },
    ]
  },
}

module.exports = nextConfig
