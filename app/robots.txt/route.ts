import { originOf } from '@/lib/origin'
import { indexableHost } from '@/lib/request'
import { robotsTxt } from '@/lib/sitemap'

/**
 * robots.txt for the store this host is (the proxy leaves this path alone). It needs no backend call. On Vercel's own
 * addresses it names no sitemap but still lets crawlers in: they must fetch a page to see its noindex.
 */
export function GET(request: Request): Response {
  const sitemap = indexableHost(request.headers.get('host') ?? '')
  return new Response(robotsTxt(originOf(request.headers), sitemap), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  })
}
