import type { NextConfig } from 'next'

const api = process.env.NEXT_PUBLIC_API_URL ? new URL(process.env.NEXT_PUBLIC_API_URL) : null
/** Extra picture hosts for the optimizer (a CDN), comma-separated; pictures elsewhere load unoptimized. */
const extraImageHosts = (process.env.IMAGE_HOSTS ?? '').split(',').map((h) => h.trim()).filter(Boolean)

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  transpilePackages: ['@souqly/core', '@souqly/theme-naseem'],
  images: {
    // Product and category pictures come from the backend's storage, or a CDN named in IMAGE_HOSTS.
    remotePatterns: [
      ...(api ? [{ protocol: api.protocol.replace(':', '') as 'https' | 'http', hostname: api.hostname, pathname: '/storage/**' }] : []),
      ...extraImageHosts.map((hostname) => ({ protocol: 'https' as const, hostname, pathname: '/**' })),
    ],
  },
  // What the themes' <Media> may send through the optimizer.
  env: { NEXT_PUBLIC_IMAGE_HOSTS: [...(api ? [api.hostname] : []), ...extraImageHosts].join(',') },
  poweredByHeader: false,
}

export default nextConfig
