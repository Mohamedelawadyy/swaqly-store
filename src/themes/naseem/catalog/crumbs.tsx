import { localizedHref, pickText, type Category, type Locale } from '@/core'
import { catalogCopy } from './copy'

const nameOf = (c: Category, locale: Locale) => pickText(c.name, locale) ?? c.name_text
const hrefOf = (c: Category, locale: Locale) => localizedHref(locale, `/categories/${c.slug}`)

/** Home / every category above this one / this one (from parent_id in the store's category list). */
export function Crumbs({ category, categories, locale }: { category: Category; categories: Category[]; locale: Locale }) {
  const byId = new Map(categories.map((c) => [c.id, c]))
  const above: Category[] = []
  const seen = new Set([category.id])
  for (let parent = category.parent_id ? byId.get(category.parent_id) : undefined; parent && !seen.has(parent.id); ) {
    seen.add(parent.id)
    above.unshift(parent)
    parent = parent.parent_id ? byId.get(parent.parent_id) : undefined
  }
  return <Trail above={above.map((c) => ({ key: c.id, name: nameOf(c, locale), href: hrefOf(c, locale) }))} current={nameOf(category, locale)} locale={locale} />
}

/** Home / the links above / the page itself (not a link). */
export function Trail({ above = [], current, locale }: { above?: { key: string; name: string; href: string }[]; current: string; locale: Locale }) {
  const t = catalogCopy[locale]
  return (
    <nav aria-label={t.crumbs} className="nsm:pt-5 nsm:text-sm nsm:text-muted">
      <ol className="nsm:flex nsm:flex-wrap nsm:items-center nsm:gap-x-2 nsm:gap-y-1">
        <li>
          <a href={localizedHref(locale, '/')} className="nsm:hover:text-primary">
            {t.home}
          </a>
        </li>
        {above.map((c) => (
          <li key={c.key} className="nsm:flex nsm:items-center nsm:gap-2">
            <span aria-hidden="true">/</span>
            <a href={c.href} className="nsm:hover:text-primary">
              {c.name}
            </a>
          </li>
        ))}
        <li className="nsm:flex nsm:items-center nsm:gap-2">
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="nsm:font-medium nsm:text-ink">
            {current}
          </span>
        </li>
      </ol>
    </nav>
  )
}

const chip =
  'nsm:inline-flex nsm:min-h-11 nsm:shrink-0 nsm:items-center nsm:rounded-full nsm:border nsm:px-4 nsm:text-sm nsm:font-medium nsm:transition'

/** «All» and each direct child, as chips (none when the category has no children). */
export function SubCategories({ category, categories, locale }: { category: Category; categories: Category[]; locale: Locale }) {
  const t = catalogCopy[locale]
  const children = categories.filter((c) => c.parent_id === category.id).sort((a, b) => a.position - b.position)
  if (children.length === 0) return null
  const label = (c: Category, name: string) => (typeof c.products_count === 'number' ? `${name} · ${c.products_count}` : name)
  return (
    <nav aria-label={t.subNav(nameOf(category, locale))} className="nsm:-mx-5 nsm:overflow-x-auto nsm:px-5 nsm:pb-1 nsm:[scrollbar-width:none]">
      <ul className="nsm:flex nsm:gap-2">
        <li>
          <a
            href={hrefOf(category, locale)}
            aria-current="page"
            className={`${chip} nsm:border-transparent nsm:bg-brand nsm:text-on-primary nsm:shadow-brand`}
          >
            {label(category, t.all)}
          </a>
        </li>
        {children.map((c) => (
          <li key={c.id}>
            <a href={hrefOf(c, locale)} className={`${chip} nsm:border-line nsm:bg-surface nsm:shadow-soft nsm:hover:border-primary nsm:hover:text-primary`}>
              {label(c, nameOf(c, locale))}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
