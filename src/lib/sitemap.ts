import { LOCALES, localizedHref, type Locale } from '@/core'

/** Pages for one shopper only, or endless (search): kept out of search engines. */
const PRIVATE = ['/cart', '/checkout', '/account', '/orders', '/track', '/unsubscribe', '/search']

/**
 * robots.txt for one store: everything public, the private pages in both languages left out, and where the sitemap is
 * (unless `sitemap` is false: an address whose copy must not be advertised).
 */
export function robotsTxt(origin: string, sitemap = true): string {
  const lines = ['User-agent: *', 'Allow: /']
  for (const locale of LOCALES) for (const path of PRIVATE) lines.push(`Disallow: ${localizedHref(locale, path)}`)
  lines.push('Disallow: /api/')
  if (sitemap) lines.push('', `Sitemap: ${origin}/sitemap.xml`)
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

/** A path percent-encoded exactly once (sitemaps want encoded addresses), whether the store sent it encoded or not. */
function encoded(path: string): string {
  try {
    return encodeURI(decodeURI(path))
  } catch {
    return path
  }
}

/**
 * sitemap.xml for one store: every path once per language (Arabic without a prefix, English under /en), each naming
 * its other language and x-default (Arabic), as the pages' own hreflang links do. Paths are percent-encoded once, then
 * XML's own characters are escaped.
 */
export function sitemapXml(origin: string, paths: string[]): string {
  const at = (locale: Locale, path: string) => xml(origin + localizedHref(locale, path))
  const urls: string[] = []
  for (const given of paths) {
    const path = encoded(given)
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
