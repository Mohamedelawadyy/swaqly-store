import { describe, expect, it } from 'vitest'
import { POST } from './route'

const leave = (url: string, headers: Record<string, string> = {}) =>
  POST(new Request(url, { method: 'POST', headers: { host: 'shop.test', ...headers } }))

const cleared = (res: Response) => expect(res.headers.get('set-cookie') ?? '').toMatch(/sq_preview=;.*Max-Age=0/i)

describe('POST /api/preview', () => {
  it('drops the cookie and goes back to the page it came from', async () => {
    const res = await leave('http://shop.test/api/preview', { referer: 'http://shop.test/products/x?a=1' })
    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe('/products/x?a=1')
    cleared(res)
  })

  it('anywhere but this site: the home page', async () => {
    for (const referer of ['http://evil.test/products/x', 'http://shop.test//evil.test/x', 'not a url']) {
      const res = await leave('http://shop.test/api/preview', { referer })
      expect(res.headers.get('location')).toBe('/')
    }
    expect((await leave('http://shop.test/api/preview')).headers.get('location')).toBe('/')
  })

  it('quietly, for the page itself: 204', async () => {
    const res = await leave('http://shop.test/api/preview?quiet=1', { referer: 'http://shop.test/' })
    expect(res.status).toBe(204)
    cleared(res)
  })
})
