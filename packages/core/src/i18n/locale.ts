export type Locale = 'ar' | 'en'

export const LOCALES: readonly Locale[] = ['ar', 'en']
export const DEFAULT_LOCALE: Locale = 'ar'

export const dirOf = (locale: Locale): 'rtl' | 'ltr' => (locale === 'ar' ? 'rtl' : 'ltr')

/** Arabic has no prefix; English lives under /en. */
export function splitLocalePath(pathname: string): { locale: Locale; path: string } {
  if (pathname === '/en' || pathname.startsWith('/en/')) return { locale: 'en', path: pathname.slice(3) || '/' }
  return { locale: 'ar', path: pathname || '/' }
}

export function localizedHref(locale: Locale, path: string): string {
  if (locale === 'ar') return path
  return path === '/' ? '/en' : `/en${path}`
}
