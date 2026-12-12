import type { NextConfig } from 'next'

const api = process.env.NEXT_PUBLIC_API_URL ? new URL(process.env.NEXT_PUBLIC_API_URL) : null

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  transpilePackages: ['@souqly/core', '@souqly/theme-naseem'],
  images: {
    // Product and category pictures come from the backend's storage.
    remotePatterns: api ? [{ protocol: api.protocol.replace(':', '') as 'https' | 'http', hostname: api.hostname, pathname: '/storage/**' }] : [],
  },
  poweredByHeader: false,
}

export default nextConfig
