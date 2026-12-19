import { describe, expect, it } from 'vitest'
import { robotsTxt, sitemapXml } from './sitemap'

const origin = 'https://shop.test'

describe('robotsTxt', () => {
  it('keeps private pages out, in both languages, and names the sitemap', () => {
    const text = robotsTxt(origin)
    for (const path of ['/cart', '/checkout', '/account', '/orders', '/track', '/unsubscribe', '/search']) {
      expect(text).toContain(`Disallow: ${path}\n`)
      expect(text).toContain(`Disallow: /en${path}\n`)
    }
    expect(text).toContain('Disallow: /api/\n')
    expect(text.startsWith('User-agent: *\nAllow: /\n')).toBe(true)
    expect(text.trimEnd().endsWith(`Sitemap: ${origin}/sitemap.xml`)).toBe(true)
  })

  it('without a sitemap: the same rules, no Sitemap line', () => {
    const text = robotsTxt(origin, false)
    expect(text).toContain('Disallow: /checkout\n')
    expect(text).not.toContain('Sitemap:')
  })
})

describe('sitemapXml', () => {
  it('each path in both languages, with its alternates', () => {
    const xml = sitemapXml(origin, ['/', '/products/a&b'])
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true)
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"')
    expect(xml.match(/<url>/g)).toHaveLength(4)
    expect(xml).toContain('<loc>https://shop.test/</loc>')
    expect(xml).toContain('<loc>https://shop.test/en</loc>')
    expect(xml).toContain('<loc>https://shop.test/en/products/a&amp;b</loc>')
    expect(xml).not.toContain('&amp;amp;')
    expect(xml.match(/<xhtml:link /g)).toHaveLength(12)
    expect(xml).toContain(
      '<xhtml:link rel="alternate" hreflang="x-default" href="https://shop.test/products/a&amp;b"/>',
    )
  })

  it('an Arabic slug is percent-encoded once, however the store gave it', () => {
    expect(sitemapXml(origin, ['/products/%D8%AA'])).toContain('<loc>https://shop.test/products/%D8%AA</loc>')
    expect(sitemapXml(origin, ['/products/ت'])).toContain('<loc>https://shop.test/products/%D8%AA</loc>')
  })

  it('stops at 50,000 addresses', () => {
    const paths = Array.from({ length: 30_000 }, (_, i) => `/products/p${i}`)
    expect(sitemapXml(origin, paths).match(/<url>/g)).toHaveLength(50_000)
  })
})
