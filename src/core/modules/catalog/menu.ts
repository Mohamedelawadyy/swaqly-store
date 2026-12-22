import type { Category, StorefrontProduct } from '../../contract'
import { pickText, type Locale } from '../../shared/i18n'

/**
 * A restaurant's storefront reads as a menu (spec 2026-12-22): its own /menu page and «delivery» wording. The
 * business type decides, until the backend says whether capabilities.daily_menu should (backend-requests §5.4).
 */
export function isRestaurant(store: { blueprint?: string | null }): boolean {
  return store.blueprint === 'restaurant'
}

/** One group of the menu: a category, or (id null) everything whose category is not shown. */
export interface MenuSection {
  id: string | null
  slug: string | null
  /** The category's name in the page's language; empty for the «others» group, which the theme names. */
  name: string
  items: StorefrontProduct[]
}

/**
 * The menu's groups in the merchant's order: top-level categories by position, each followed by its sub-categories
 * (depth first). Products of an inactive or unknown category, or of none, go in a last group; empty groups are dropped.
 */
export function menuSections(categories: Category[], products: StorefrontProduct[], locale: Locale): MenuSection[] {
  const byId = new Map(categories.map((c) => [c.id, c]))
  const visible = (c: Category) => c.is_active && (c.status ?? 'active') === 'active'
  // Hidden with its whole branch (contract: an archived or switched-off category hides its sub-categories too).
  const shownChain = (c: Category, seen = new Set<string>()): boolean => {
    if (!visible(c) || seen.has(c.id)) return false
    if (c.parent_id === null) return true
    const parent = byId.get(c.parent_id)
    return parent !== undefined && shownChain(parent, seen.add(c.id))
  }
  const shown = categories.filter((c) => shownChain(c))
  const children = new Map<string | null, Category[]>()
  for (const c of shown) children.set(c.parent_id, [...(children.get(c.parent_id) ?? []), c])
  const ordered: Category[] = []
  const walk = (parent: string | null) => {
    for (const c of [...(children.get(parent) ?? [])].sort((a, b) => a.position - b.position)) {
      ordered.push(c)
      walk(c.id)
    }
  }
  walk(null)

  const byCategory = new Map<string, StorefrontProduct[]>()
  const others: StorefrontProduct[] = []
  const known = new Set(ordered.map((c) => c.id))
  for (const p of products) {
    const id = p.category?.id
    if (id && known.has(id)) byCategory.set(id, [...(byCategory.get(id) ?? []), p])
    else others.push(p)
  }
  const sections: MenuSection[] = ordered
    .filter((c) => byCategory.has(c.id))
    .map((c) => ({ id: c.id, slug: c.slug, name: pickText(c.name, locale) ?? c.name_text, items: byCategory.get(c.id)! }))
  if (others.length > 0) sections.push({ id: null, slug: null, name: '', items: others })
  return sections
}
