import { describe, expect, it } from 'vitest'
import { linkableHost, STORE_META, storageScope } from './scope'

const page = (host: string, store?: string) =>
  ({
    location: { host, hostname: host.replace(/:\d+$/, '') },
    document: {
      querySelector: (selector: string) =>
        selector === `meta[name="${STORE_META}"]` && store !== undefined ? { getAttribute: () => store } : null,
    },
  }) as unknown as Window

describe('storageScope', () => {
  it("a store's own domain: its host, as before (saved carts and sign-ins stay where they are)", () => {
    expect(storageScope(page('shop.example.com', 'shop.example.com'))).toBe('shop.example.com')
  })

  it('a Vercel or local address shows many stores: each keeps its own cart, sign-in and orders', () => {
    expect(storageScope(page('swaqly-store.vercel.app', 'nile'))).toBe('swaqly-store.vercel.app/nile')
    expect(storageScope(page('swaqly-store.vercel.app', 'cairo'))).toBe('swaqly-store.vercel.app/cairo')
    expect(storageScope(page('localhost:3000', 'demo'))).toBe('localhost:3000/demo')
  })

  it('without the store named on the page: the host', () => {
    expect(storageScope(page('swaqly-store.vercel.app'))).toBe('swaqly-store.vercel.app')
  })
})

describe('linkableHost', () => {
  it('local and Vercel addresses name no store; anything else does', () => {
    expect(linkableHost('localhost')).toBe(true)
    expect(linkableHost('[::1]')).toBe(true)
    expect(linkableHost('X.Vercel.App')).toBe(true)
    expect(linkableHost('vercel.app.example.com')).toBe(false)
    expect(linkableHost('shop.example.com')).toBe(false)
  })
})
