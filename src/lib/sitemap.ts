import { LOCALES, localizedHref, type Locale } from '@/core'

/** Pages for one shopper only, or endless (search): kept out of search engines. */
const PRIVATE = ['/cart', '/checkout', '/account', '/orders', '/track', '/unsubscribe', '/search']

/** robots.txt for one store: everything public, the private pages in both languages left out, and where the sitemap is. */
export function robotsTxt(origin: string): string {
  const lines = ['User-agent: *', 'Allow: /']
  for (const locale of LOCALES) for (const path of PRIVATE) lines.push(`Disallow: ${localizedHref(locale, path)}`)
  lines.push('Disallow: /api/', '', `Sitemap: ${origin}/sitemap.xml`)
  return lines.join('\n') + '\n'
}

/** The most addresses one sitemap file may hold (sitemaps.org). */
const MAX_URLS = 50_000

const xml = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')

/**
 * sitemap.xml for one store: every path once per language (Arabic without a prefix, English under /en), each naming
 * its other language and x-default (Arabic), as the pages' own hreflang links do. Paths come as the store gave them
 * (already percent-encoded); only XML's own characters are escaped here.
 */
export function sitemapXml(origin: string, paths: string[]): string {
  const at = (locale: Locale, path: string) => xml(origin + localizedHref(locale, path))
  const urls: string[] = []
  for (const path of paths) {
    const links = [
      `<xhtml:link rel="alternate" hreflang="ar" href="${at('ar', path)}"/>`,
      `<xhtml:link rel="alternate" hreflang="en" href="${at('en', path)}"/>`,
      `<xhtml:link rel="alternate" hreflang="x-default" href="${at('ar', path)}"/>`,
    ].join('')
    for (const locale of LOCALES) {
      if (urls.length === MAX_URLS) break
      urls.push(`<url><loc>${at(locale, path)}</loc>${links}</url>`)
    }
  }
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    urls.join('\n') +
    '\n</urlset>\n'
  )
}
