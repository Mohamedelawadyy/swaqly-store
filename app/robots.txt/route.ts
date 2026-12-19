import { originOf } from '@/lib/origin'
import { robotsTxt } from '@/lib/sitemap'

/** robots.txt for the store this host is (the proxy leaves this path alone). It needs no backend call. */
export function GET(request: Request): Response {
  return new Response(robotsTxt(originOf(request.headers)), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  })
}
