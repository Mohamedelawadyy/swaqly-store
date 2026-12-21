import { describe, expect, it } from 'vitest'
import {
  DEVICE_COOKIE,
  forwardedCookieHeader,
  indexableHost,
  PREVIEW_COOKIE,
  REF_COOKIE,
  resolveIncoming,
  STORE_COOKIE,
} from './request'

const env = { DEV_STORE: 'demo' }
const incoming = (host: string, pathname: string, cookies: Record<string, string> = {}) => ({
  host,
  pathname,
  cookies: new Map(Object.entries(cookies)),
})

describe('indexableHost', () => {
  it("Vercel's own addresses are kept out of search engines, whatever the case or port", () => {
    expect(indexableHost('swaqly-store.vercel.app')).toBe(false)
    expect(indexableHost('X.Vercel.App:443')).toBe(false)
  })

  it("a store's domain, a local address, or a domain that only contains vercel.app are indexable", () => {
    expect(indexableHost('shop.example.com')).toBe(true)
    expect(indexableHost('localhost:3210')).toBe(true)
    expect(indexableHost('vercel.app.example.com')).toBe(true)
  })

  it('resolveIncoming says the same', () => {
    expect(resolveIncoming(incoming('x.vercel.app', '/'), env).indexable).toBe(false)
    expect(resolveIncoming(incoming('shop.example.com', '/'), env).indexable).toBe(true)
  })
})

describe('resolveIncoming', () => {
  it('a friend code in ?ref= is kept, upper-cased; anything else is ignored', () => {
    const known = { [DEVICE_COOKIE]: 'd' }
    const at = (search: string) =>
      resolveIncoming({ ...incoming('shop.example.com', '/products/x', known), search }, env).setCookies
    expect(at('?ref=k7mnp2qr')).toEqual([[REF_COOKIE, 'K7MNP2QR']])
    expect(at('?utm=x&ref=AB12')).toEqual([[REF_COOKIE, 'AB12']])
    for (const bad of ['', '?ref=', '?ref=ab', '?ref=has space', '?ref=<x>', `?ref=${'A'.repeat(33)}`])
      expect(at(bad)).toEqual([])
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
    expect(resolveIncoming(incoming('localhost:3000', '/'), env)).toMatchObject({
      locale: 'ar',
      path: '/',
      rewriteTo: '/ar/demo',
    })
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

describe('resolveIncoming: preview', () => {
  const known = { [DEVICE_COOKIE]: 'd' }
  const at = (pathname: string, search: string, cookies: Record<string, string> = known) =>
    resolveIncoming({ ...incoming('shop.example.com', pathname, cookies), search }, env)

  it('a preview link: the token goes into a cookie and the address loses it, keeping the rest', () => {
    const r = at('/products/x', '?preview_token=pv1.a.b.c&ref=AB12&page=2')
    expect(r.redirectTo).toBe('/products/x?ref=AB12&page=2')
    expect(r.setCookies).toContainEqual([PREVIEW_COOKIE, 'pv1.a.b.c'])
    expect(r.setCookies).toContainEqual([REF_COOKIE, 'AB12'])
    expect(r.preview).toBe('pv1.a.b.c')
  })

  it('a token that does not look like one is dropped from the address, and no cookie is set', () => {
    const r = at('/', '?preview_token=nope')
    expect(r.redirectTo).toBe('/')
    expect(r.setCookies.find(([name]) => name === PREVIEW_COOKIE)).toBeUndefined()
    expect(r.preview).toBeNull()
  })

  it("the browser's own address keeps its language prefix", () => {
    expect(at('/en/cart', '?preview_token=pv1.x').redirectTo).toBe('/en/cart')
  })

  it('the cookie carries the preview on later visits', () => {
    const r = at('/', '', { ...known, [PREVIEW_COOKIE]: 'pv1.k' })
    expect(r.redirectTo).toBeNull()
    expect(r.preview).toBe('pv1.k')
  })

  it('a broken link ends the preview: the cookie is cleared, so the next page is the published store too', () => {
    const r = at('/', '?preview_token=nope', { ...known, [PREVIEW_COOKIE]: 'pv1.old' })
    expect(r.preview).toBeNull()
    expect(r.clearCookies).toEqual([PREVIEW_COOKIE])
  })

  it('a cookie that holds no token is cleared', () => {
    expect(at('/', '', { ...known, [PREVIEW_COOKIE]: 'not a token' }).clearCookies).toEqual([PREVIEW_COOKIE])
  })

  it('nothing is cleared without the cookie, with a good link, or with a good cookie', () => {
    expect(at('/', '?preview_token=nope').clearCookies).toEqual([])
    expect(at('/', '?preview_token=pv1.new', { ...known, [PREVIEW_COOKIE]: 'pv1.old' }).clearCookies).toEqual([])
    expect(at('/', '', { ...known, [PREVIEW_COOKIE]: 'pv1.k' }).clearCookies).toEqual([])
    expect(at('/', '').clearCookies).toEqual([])
  })

  it('no preview: nothing changes', () => {
    expect(at('/', '')).toMatchObject({ redirectTo: null, preview: null })
    expect(at('/', '', { ...known, [PREVIEW_COOKIE]: 'not a token' }).preview).toBeNull()
  })
})

describe('resolveIncoming: store from the link', () => {
  const vercel = 'swaqly-store.vercel.app'
  it('?store= on a Vercel address: 303 without it, a cookie, and that store', () => {
    const r = resolveIncoming({ ...incoming(vercel, '/en/products/x'), search: '?store=Nile&page=2' }, env)
    expect(r.redirectTo).toBe('/en/products/x?page=2')
    expect(r.setCookies).toContainEqual([STORE_COOKIE, 'nile'])
    expect(r.store).toBe('nile')
  })

  it('the cookie picks the store on later visits, on Vercel and localhost', () => {
    expect(resolveIncoming(incoming(vercel, '/', { sq_store: 'nile' }), env).store).toBe('nile')
    expect(resolveIncoming(incoming('localhost:3000', '/', { sq_store: 'nile' }), env).store).toBe('nile')
  })

  it('a bad value is dropped from the address, sets nothing, and DEV_STORE shows', () => {
    const r = resolveIncoming({ ...incoming(vercel, '/'), search: '?store=a_b' }, env)
    expect(r.redirectTo).toBe('/')
    expect(r.setCookies.some(([n]) => n === STORE_COOKIE)).toBe(false)
    expect(r.store).toBe('demo')
    expect(resolveIncoming(incoming(vercel, '/', { sq_store: '../x' }), env).store).toBe('demo')
  })

  it("a store's own domain ignores ?store= and the cookie, and does not redirect", () => {
    const r = resolveIncoming({ ...incoming('shop.example.com', '/', { sq_store: 'nile' }), search: '?store=other' }, env)
    expect(r.store).toBe('shop.example.com')
    expect(r.redirectTo).toBeNull()
  })

  it('with a preview link: one redirect, both cookies, both parameters gone', () => {
    const r = resolveIncoming({ ...incoming(vercel, '/'), search: '?store=nile&preview_token=pv1.a.b.c&x=1' }, env)
    expect(r.redirectTo).toBe('/?x=1')
    expect(r.setCookies).toContainEqual([STORE_COOKIE, 'nile'])
    expect(r.setCookies).toContainEqual([PREVIEW_COOKIE, 'pv1.a.b.c'])
    expect(r.preview).toBe('pv1.a.b.c')
  })

  it("switching store ends the other store's preview; the same store keeps it", () => {
    const cookies = { sq_store: 'nile', sq_preview: 'pv1.old' }
    const other = resolveIncoming({ ...incoming(vercel, '/', cookies), search: '?store=cairo' }, env)
    expect(other.preview).toBeNull()
    expect(other.clearCookies).toContain(PREVIEW_COOKIE)
    const same = resolveIncoming({ ...incoming(vercel, '/', cookies), search: '?store=nile' }, env)
    expect(same.preview).toBe('pv1.old')
    expect(same.clearCookies).toEqual([])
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
