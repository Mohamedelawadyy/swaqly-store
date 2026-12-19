import { loadSitemapPaths } from '@/lib/data'
import { originOf } from '@/lib/origin'
import { indexableHost, resolveIncoming } from '@/lib/request'
import { sitemapXml } from '@/lib/sitemap'

/**
 * sitemap.xml for the store this host is (the proxy leaves this path alone, so the store is found here the same way).
 * A store that cannot be listed now is a 503 to try again later, never an empty file that would drop its pages.
 */
export async function GET(request: Request): Promise<Response> {
  // Vercel's own addresses are a copy of a store kept out of search engines: nothing to advertise.
  if (!indexableHost(request.headers.get('host') ?? '')) return new Response('Not found', { status: 404 })
  let store: string
  try {
    store = resolveIncoming(
      { host: request.headers.get('host') ?? '', pathname: '/', cookies: new Map() },
      { DEV_STORE: process.env.DEV_STORE },
    ).store
  } catch {
    return new Response('Not found', { status: 404 })
  }
  const loaded = await loadSitemapPaths(store)
  if (!loaded.ok) {
    return loaded.problem === 'store_not_found'
      ? new Response('Not found', { status: 404 })
      : new Response('Try again later', { status: 503, headers: { 'Retry-After': '3600' } })
  }
  return new Response(sitemapXml(originOf(request.headers), loaded.value), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  })
}
