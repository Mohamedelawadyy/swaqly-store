import { localizedHref, pickText, type Category, type Locale } from '@souqly/core'

/** Active top-level categories in the merchant's order, as links. */
export function navLinks(categories: Category[] | undefined, locale: Locale, max = 6) {
  return (categories ?? [])
    .filter((c) => c.parent_id === null && c.is_active)
    .sort((a, b) => a.position - b.position)
    .slice(0, max)
    .map((c) => ({ href: localizedHref(locale, `/categories/${c.slug}`), label: pickText(c.name, locale) ?? c.name_text }))
}
