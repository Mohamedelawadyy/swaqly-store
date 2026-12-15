import { localizedHref, pickText, type CatalogListing, type Category, type Locale } from '@/core'
import type { ReactNode } from 'react'
import { Button } from '../ui/button'
import { ProductCard } from '../ui/product-card'
import { catalogCopy } from './copy'
import { FilterForm, SortForm } from './filter-form'
import { chosenCount, listHref } from './href'

export interface ListingProps {
  listing: CatalogListing
  /** The page's own localized path, e.g. /categories/men or /en/search. */
  base: string
  locale: Locale
  reviews: boolean
  /** Search pages: no option counts while q is set. */
  searching: boolean
  /** Top-level categories, offered when nothing is found. */
  categories: Category[]
  /** "Category is empty" or "store is empty" for an unfiltered empty list. */
  emptyText: string
  /** The grid and pager: the "show more" island in the app, the plain server list without it. */
  renderList?: (list: { items: ReactNode; label: string }) => ReactNode
}

const FILTERS_ID = 'nsm-catalog-filters'

/** Filters, sort, chosen chips, the grid and the pager, with every empty and error state (spec §8). */
export function Listing({ listing, base, locale, reviews, searching, categories, emptyText, renderList }: ListingProps) {
  const t = catalogCopy[locale]
  const { query, products, meta, filters } = listing
  const narrowed = Boolean(query.q) || chosenCount(query) > 0
  const hasFilters = filters !== null && filters.some((f) => f.options.length > 0)

  const items = products.map((product, i) => (
    <li key={product.id}>
      <ProductCard product={product} locale={locale} priority={i < 4} />
    </li>
  ))

  let body: ReactNode
  if (listing.failed) {
    body = (
      <State title={t.failed}>
        <Button href={listHref(base, query, { page: query.page })}>{t.retry}</Button>
      </State>
    )
  } else if (products.length === 0 && query.page > 1 && meta.total > 0) {
    body = (
      <State title={t.beyond}>
        <Button href={listHref(base, query)}>{t.firstPage}</Button>
      </State>
    )
  } else if (products.length === 0 && (narrowed || query.rating)) {
    body = (
      <State title={query.q ? t.noResultsFor(query.q) : t.noResults} hint={t.noResultsHint}>
        <Button href={listHref(base, query, { fields: {}, rating: null })}>{t.clearFilters}</Button>
        <TopCategories categories={categories} locale={locale} label={t.browseCategories} />
      </State>
    )
  } else if (products.length === 0) {
    body = (
      <State title={emptyText}>
        <Button href={localizedHref(locale, '/search')}>{t.browseAll}</Button>
      </State>
    )
  } else {
    const list = renderList ? (
      renderList({ items, label: t.products })
    ) : (
      <ProductList items={items} label={t.products} />
    )
    body = (
      <>
        {list}
        {renderList ? null : <Pager listing={listing} base={base} locale={locale} />}
      </>
    )
  }

  return (
    <div className="nsm:grid nsm:gap-8 nsm:pb-14 nsm:nav:grid-cols-[15rem_1fr]">
      {hasFilters ? (
        <aside className="nsm:nav:sticky nsm:nav:top-28 nsm:nav:self-start" data-catalog-panel="">
          <h2 className="nsm:mb-3 nsm:text-lg nsm:font-bold">{t.filters}</h2>
          <FilterForm id={FILTERS_ID} filters={filters!} query={query} reviews={reviews} showCounts={!(searching && query.q)} locale={locale} />
        </aside>
      ) : null}
      <div className={hasFilters ? '' : 'nsm:nav:col-span-2'}>
        {listing.dropped.length > 0 ? (
          <p role="status" className="nsm:mb-4 nsm:rounded-theme nsm:bg-soft nsm:px-4 nsm:py-3 nsm:text-sm">
            {t.dropped}
          </p>
        ) : null}
        <div className="nsm:mb-4 nsm:flex nsm:flex-wrap nsm:items-center nsm:justify-between nsm:gap-3">
          <p className="nsm:text-sm nsm:text-muted">{products.length > 0 ? t.showing(products.length, meta.total) : null}</p>
          <SortForm query={query} reviews={reviews} locale={locale} />
        </div>
        <Chosen listing={listing} base={base} locale={locale} />
        {body}
      </div>
    </div>
  )
}

export function ProductList({ items, label, children }: { items: ReactNode; label: string; children?: ReactNode }) {
  return (
    <ul aria-label={label} className="nsm:grid nsm:grid-cols-2 nsm:gap-x-4 nsm:gap-y-8 nsm:md:gap-5 nsm:lg:grid-cols-3">
      {items}
      {children}
    </ul>
  )
}

/** «Seen n of total», «show more» as a link to the next page, and back to page 1 for a later page opened directly. */
export function Pager({ listing, base, locale }: { listing: CatalogListing; base: string; locale: Locale }) {
  const t = catalogCopy[locale]
  const { query, products, meta } = listing
  const seen = Math.min(meta.total, (query.page - 1) * meta.per_page + products.length)
  return (
    <div className="nsm:mt-10 nsm:flex nsm:flex-col nsm:items-center nsm:gap-3">
      {query.page > 1 ? (
        <a href={listHref(base, query)} className="nsm:text-sm nsm:font-semibold nsm:text-primary nsm:underline-offset-4 nsm:hover:underline">
          {t.earlier}
        </a>
      ) : null}
      <p className="nsm:text-sm nsm:text-muted">{t.seen(seen, meta.total)}</p>
      {query.page < meta.last_page ? (
        <Button href={listHref(base, query, { page: query.page + 1 })} variant="outline" size="lg">
          {t.more}
        </Button>
      ) : null}
    </div>
  )
}

/** The chosen filters as chips: each link drops its own value; «clear all» drops every filter (q and sort stay). */
function Chosen({ listing, base, locale }: { listing: CatalogListing; base: string; locale: Locale }) {
  const t = catalogCopy[locale]
  const { query, filters } = listing
  const chips: { key: string; label: string; href: string }[] = []
  for (const [key, values] of Object.entries(query.fields)) {
    const filter = filters?.find((f) => f.key === key)
    for (const value of values) {
      const option = filter?.options.find((o) => o.value === value)
      const label = filter?.type === 'boolean' ? filter.label_text : (option?.label_text ?? value)
      const rest = values.filter((v) => v !== value)
      const fields = { ...query.fields }
      if (rest.length > 0) fields[key] = rest
      else delete fields[key]
      chips.push({ key: `${key}=${value}`, label, href: listHref(base, query, { fields }) })
    }
  }
  if (query.rating) chips.push({ key: 'rating', label: t.rating4, href: listHref(base, query, { rating: null }) })
  if (chips.length === 0) return null
  return (
    <div className="nsm:mb-5 nsm:flex nsm:flex-wrap nsm:items-center nsm:gap-2">
      <ul aria-label={t.active} className="nsm:flex nsm:flex-wrap nsm:gap-2">
        {chips.map((chip) => (
          <li key={chip.key}>
            <a
              href={chip.href}
              aria-label={t.remove(chip.label)}
              className="nsm:inline-flex nsm:min-h-11 nsm:items-center nsm:gap-2 nsm:rounded-full nsm:bg-soft nsm:px-4 nsm:text-sm nsm:font-medium nsm:hover:bg-soft-2"
            >
              {chip.label}
              <span aria-hidden="true">×</span>
            </a>
          </li>
        ))}
      </ul>
      <a href={listHref(base, query, { fields: {}, rating: null })} className="nsm:px-2 nsm:text-sm nsm:font-semibold nsm:text-primary nsm:underline-offset-4 nsm:hover:underline">
        {t.clearAll}
      </a>
    </div>
  )
}

function State({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="nsm:flex nsm:flex-col nsm:items-center nsm:gap-4 nsm:rounded-theme-l nsm:border nsm:border-line/60 nsm:bg-surface nsm:px-6 nsm:py-14 nsm:text-center nsm:shadow-soft">
      <p className="nsm:text-xl nsm:font-bold">{title}</p>
      {hint ? <p className="nsm:max-w-md nsm:text-muted">{hint}</p> : null}
      <div className="nsm:flex nsm:flex-col nsm:items-center nsm:gap-4">{children}</div>
    </div>
  )
}

function TopCategories({ categories, locale, label }: { categories: Category[]; locale: Locale; label: string }) {
  const top = categories.filter((c) => c.parent_id === null).sort((a, b) => a.position - b.position)
  if (top.length === 0) return null
  return (
    <nav aria-label={label}>
      <ul className="nsm:flex nsm:flex-wrap nsm:justify-center nsm:gap-2">
        {top.map((c) => (
          <li key={c.id}>
            <a
              href={localizedHref(locale, `/categories/${c.slug}`)}
              className="nsm:inline-flex nsm:min-h-11 nsm:items-center nsm:rounded-full nsm:border nsm:border-line nsm:px-4 nsm:text-sm nsm:font-medium nsm:hover:border-primary nsm:hover:text-primary"
            >
              {pickText(c.name, locale) ?? c.name_text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
