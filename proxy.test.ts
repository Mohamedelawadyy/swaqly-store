import { NextRequest } from 'next/server'
import { describe, expect, it } from 'vitest'
import { proxy } from './proxy'

const visit = (url: string, headers: Record<string, string> = {}) =>
  proxy(new NextRequest(url, { headers: { host: 'shop.example.com', cookie: 'sq_did=d', ...headers } }))

describe('proxy: search engines', () => {
  it("Vercel's own address: every answer says noindex", () => {
    const page = visit('https://x.vercel.app/products/x', { host: 'x.vercel.app' })
    expect(page.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    const link = visit('https://x.vercel.app/?preview_token=pv1.a.b.c', { host: 'x.vercel.app' })
    expect(link.status).toBe(303)
    expect(link.headers.get('x-robots-tag')).toBe('noindex, nofollow')
  })

  it("a store's own domain: no such header", () => {
    expect(visit('https://shop.example.com/products/x').headers.get('x-robots-tag')).toBeNull()
  })
})

describe('proxy: preview', () => {
  it('a preview link answers 303 to the address without the token, setting an HttpOnly cookie', () => {
    const res = visit('https://shop.example.com/products/x?preview_token=pv1.a.b.c&page=2')
    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe('https://shop.example.com/products/x?page=2')
    const cookie = res.headers.get('set-cookie') ?? ''
    expect(cookie).toMatch(/sq_preview=pv1\.a\.b\.c/)
    expect(cookie).toMatch(/HttpOnly/i)
    expect(cookie).toMatch(/Max-Age=86400/i)
  })

  it('with the cookie, the page gets the token and the answer is kept out of caches and search engines', () => {
    const res = visit('https://shop.example.com/', { cookie: 'sq_did=d; sq_preview=pv1.k' })
    expect(res.headers.get('x-middleware-request-x-souqly-preview')).toBe('pv1.k')
    expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(res.headers.get('cache-control')).toBe('private, no-store')
  })

  it('a broken preview link clears the old preview cookie on its 303', () => {
    const res = visit('https://shop.example.com/?preview_token=nope', { cookie: 'sq_did=d; sq_preview=pv1.old' })
    expect(res.status).toBe(303)
    const cookie = res.headers.get('set-cookie') ?? ''
    expect(cookie).toMatch(/sq_preview=;/)
    expect(cookie).toMatch(/Max-Age=0/i)
    expect(cookie).toMatch(/Path=\//i)
    expect(cookie).toMatch(/HttpOnly/i)
  })

  it("a browser's own preview header is not passed on", () => {
    const res = visit('https://shop.example.com/', { 'x-souqly-preview': 'pv1.forged' })
    expect(res.headers.get('x-middleware-request-x-souqly-preview')).toBeNull()
    expect(res.headers.get('x-robots-tag')).toBeNull()
  })
})

describe('proxy: store from the link', () => {
  it('?store= on a Vercel address answers 303 without it, keeping the store for 30 days', () => {
    const res = visit('https://x.vercel.app/?store=nile', { host: 'x.vercel.app' })
    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toMatch(/x\.vercel\.app\/$/)
    const cookie = res.headers.get('set-cookie') ?? ''
    expect(cookie).toMatch(/sq_store=nile/)
    expect(cookie).toMatch(/HttpOnly/i)
    expect(cookie).toMatch(/Max-Age=2592000/)
  })

  it('with the cookie, the page is drawn for that store', () => {
    const res = visit('https://x.vercel.app/', { host: 'x.vercel.app', cookie: 'sq_did=d; sq_store=nile' })
    expect(res.headers.get('x-middleware-rewrite')).toContain('/ar/nile')
  })
})
