import { describe, expect, it } from 'vitest'
import { GET } from './route'

describe('GET /robots.txt', () => {
  it('plain text, naming the sitemap on the same address', async () => {
    const res = GET(
      new Request('http://shop.example.com/robots.txt', {
        headers: { host: 'shop.example.com', 'x-forwarded-proto': 'https' },
      }),
    )
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('text/plain')
    const body = await res.text()
    expect(body).toContain('Disallow: /checkout\n')
    expect(body).toContain('Sitemap: https://shop.example.com/sitemap.xml')
  })

  it('localhost speaks http', async () => {
    const body = await GET(
      new Request('http://localhost:3000/robots.txt', { headers: { host: 'localhost:3000' } }),
    ).text()
    expect(body).toContain('Sitemap: http://localhost:3000/sitemap.xml')
  })
})
