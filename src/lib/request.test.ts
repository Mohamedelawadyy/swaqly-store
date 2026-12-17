import { describe, expect, it } from 'vitest'
import { DEVICE_COOKIE, forwardedCookieHeader, REF_COOKIE, resolveIncoming } from './request'

const env = { DEV_STORE: 'demo' }
const incoming = (host: string, pathname: string, cookies: Record<string, string> = {}) => ({
  host,
  pathname,
  cookies: new Map(Object.entries(cookies)),
})

describe('resolveIncoming', () => {
  it('a friend code in ?ref= is kept, upper-cased; anything else is ignored', () => {
    const known = { [DEVICE_COOKIE]: 'd' }
    const at = (search: string) => resolveIncoming({ ...incoming('shop.example.com', '/products/x', known), search }, env).setCookies
    expect(at('?ref=k7mnp2qr')).toEqual([[REF_COOKIE, 'K7MNP2QR']])
    expect(at('?utm=x&ref=AB12')).toEqual([[REF_COOKIE, 'AB12']])
    for (const bad of ['', '?ref=', '?ref=ab', '?ref=has space', '?ref=<x>', `?ref=${'A'.repeat(33)}`]) expect(at(bad)).toEqual([])
    expect(resolveIncoming(incoming('shop.example.com', '/', known), env).setCookies).toEqual([])
  })

  it('localhost uses DEV_STORE', () => {
    expect(resolveIncoming(incoming('localhost:3000', '/'), env).store).toBe('demo')
    expect(resolveIncoming(incoming('127.0.0.1:3000', '/'), env).store).toBe('demo')
  })

  it('a Vercel address (production or preview) uses DEV_STORE, and is the store without it', () => {
    expect(resolveIncoming(incoming('swaqly-store.vercel.app', '/'), env).store).toBe('demo')
    expect(resolveIncoming(incoming('swaqly-store-git-main-x.vercel.app', '/'), env).store).toBe('demo')
    expect(resolveIncoming(incoming('swaqly-store.vercel.app', '/'), {}).store).toBe('swaqly-store.vercel.app')
    expect(resolveIncoming(incoming('vercel.app.example.com', '/'), env).store).toBe('vercel.app.example.com')
  })

  it('a real host is the store, without its port', () => {
    expect(resolveIncoming(incoming('shop.example.com:443', '/'), env).store).toBe('shop.example.com')
  })

  it('English paths', () => {
    expect(resolveIncoming(incoming('shop.example.com', '/en/products/x'), env)).toMatchObject({
      locale: 'en',
      path: '/products/x',
      rewriteTo: '/en/shop.example.com/products/x',
    })
  })

  it('Arabic home', () => {
    expect(resolveIncoming(incoming('localhost:3000', '/'), env)).toMatchObject({ locale: 'ar', path: '/', rewriteTo: '/ar/demo' })
  })

  it('gives a new device a 32-character id, and keeps an existing one', () => {
    const fresh = resolveIncoming(incoming('localhost', '/'), env)
    const cookie = fresh.setCookies.find(([name]) => name === 'sq_did')
    expect(cookie?.[1]).toMatch(/^[A-Za-z0-9_-]{32}$/)
    const known = resolveIncoming(incoming('localhost', '/', { sq_did: 'a'.repeat(32) }), env)
    expect(known.setCookies).toEqual([])
  })

  it('a host that is not a plain host name is refused', () => {
    expect(() => resolveIncoming(incoming('bad host/..', '/'), env)).toThrow()
  })

  it('a path with a malformed escape is refused (Next itself answers those with a 500)', () => {
    expect(() => resolveIncoming(incoming('shop.test', '/products/%'), env)).toThrow()
    expect(() => resolveIncoming(incoming('shop.test', '/products/%E0%A4%A'), env)).toThrow()
    expect(resolveIncoming(incoming('shop.test', '/products/%D8%AA'), env).path).toBe('/products/%D8%AA')
  })

  it('a path longer than the backend accepts (500) is refused', () => {
    expect(() => resolveIncoming(incoming('shop.test', '/' + 'a'.repeat(500)), env)).toThrow()
    expect(resolveIncoming(incoming('shop.test', '/' + 'a'.repeat(499)), env).path).toHaveLength(500)
    // counted decoded: 200 Arabic letters are 1200 characters encoded, 201 decoded with the slash
    expect(resolveIncoming(incoming('shop.test', '/' + '%D8%AA'.repeat(200)), env).locale).toBe('ar')
  })
})

describe('forwardedCookieHeader', () => {
  it('a first visit: the new device cookie is the whole header', () => {
    expect(forwardedCookieHeader(null, [['sq_did', 'abc']])).toBe('sq_did=abc')
  })

  it('appends to the cookies the browser sent', () => {
    expect(forwardedCookieHeader('a=1', [['sq_did', 'abc']])).toBe('a=1; sq_did=abc')
  })

  it('nothing new: the header as it was', () => {
    expect(forwardedCookieHeader('a=1', [])).toBe('a=1')
  })
})
