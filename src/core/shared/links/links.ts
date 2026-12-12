import type { StorefrontRenderData, ThemeLinkValue } from '../../contract'
import { localizedHref, type Locale } from '../i18n'

const SAFE_ABSOLUTE = /^https?:\/\//i

/** Where a theme link goes; null when it goes nowhere (none, a reference no longer available, an unsafe url). */
export function linkHref(link: ThemeLinkValue | null, data: StorefrontRenderData, locale: Locale): string | null {
  if (!link) return null
  switch (link.type) {
    case 'none':
      return null
    case 'url': {
      const url = link.url.trim()
      if (SAFE_ABSOLUTE.test(url)) return url
      if (url.startsWith('/') && !url.startsWith('//') && isPlainPath(url)) return localizedHref(locale, url)
      return null
    }
    case 'product': {
      const slug = data.products[link.id]?.slug
      return slug ? localizedHref(locale, `/products/${slug}`) : null
    }
    case 'category': {
      const slug = data.categories[link.id]?.slug
      return slug ? localizedHref(locale, `/categories/${slug}`) : null
    }
    case 'page': {
      const slug = data.pages[link.id]?.slug
      return slug ? localizedHref(locale, `/pages/${slug}`) : null
    }
  }
}

/** Browsers read a backslash as `/` and drop tabs and newlines, so "/" + backslash + "evil.test" would leave the store. */
function isPlainPath(url: string): boolean {
  for (const char of url) {
    const code = char.charCodeAt(0)
    if (char === '\\' || code < 0x20 || code === 0x7f) return false
  }
  return true
}
