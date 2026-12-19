import { beforeEach, describe, expect, it, vi } from 'vitest'

const loadSitemapPaths = vi.fn()
vi.mock('@/lib/data', () => ({ loadSitemapPaths }))

const { GET } = await import('./route')

const get = (host: string, headers: Record<string, string> = {}) =>
  GET(new Request(`http://${host}/sitemap.xml`, { headers: { host, ...headers } }))

beforeEach(() => loadSitemapPaths.mockReset())

describe('GET /sitemap.xml', () => {
  it("the store's paths, on the address it was asked at", async () => {
    loadSitemapPaths.mockResolvedValue({ ok: true, value: ['/', '/products/x'] })
    const res = await get('shop.example.com', { 'x-forwarded-proto': 'https' })
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('application/xml')
    expect(loadSitemapPaths).toHaveBeenCalledWith('shop.example.com')
    const body = await res.text()
    expect(body).toContain('<loc>https://shop.example.com/products/x</loc>')
    expect(body).toContain('<loc>https://shop.example.com/en/products/x</loc>')
  })

  it('the backend unreachable: 503, to be tried again, never an empty sitemap', async () => {
    loadSitemapPaths.mockResolvedValue({ ok: false, problem: 'unavailable' })
    const res = await get('shop.example.com')
    expect(res.status).toBe(503)
    expect(res.headers.get('retry-after')).toBe('3600')
  })

  it("Vercel's own address: 404, the store's copy there is not advertised", async () => {
    loadSitemapPaths.mockResolvedValue({ ok: true, value: ['/'] })
    expect((await get('x.vercel.app')).status).toBe(404)
    expect(loadSitemapPaths).not.toHaveBeenCalled()
  })

  it('an unknown store, or a host that names none: 404', async () => {
    loadSitemapPaths.mockResolvedValue({ ok: false, problem: 'store_not_found' })
    expect((await get('ghost.example.com')).status).toBe(404)
    expect((await GET(new Request('http://x/sitemap.xml', { headers: { host: 'bad host' } }))).status).toBe(404)
  })
})
