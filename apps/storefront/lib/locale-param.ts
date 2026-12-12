import { LOCALES, type Locale } from '@souqly/core'
import { notFound } from 'next/navigation'

/**
 * The [locale] segment, refused unless it is a real language. Only the proxy's rewrite gives one; a path it skips
 * (/themes/x, /api/x, …) would land here as {locale: 'themes', store: 'x'} and draw another store under this host.
 * Every segment checks it: Next renders the layouts and the page in parallel, so the root layout alone is too late.
 */
export function localeParam(raw: string): Locale {
  if (!LOCALES.includes(raw as Locale)) notFound()
  return raw as Locale
}
