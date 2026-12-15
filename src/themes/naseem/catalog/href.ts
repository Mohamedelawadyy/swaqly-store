import { catalogHref, type CatalogQuery } from '@/core'

/**
 * A link to this list with `change` applied: "?…" when there is a query, else the page's own path (an empty href
 * would keep the current query).
 */
export function listHref(base: string, query: CatalogQuery, change: Partial<CatalogQuery> = {}): string {
  return catalogHref(query, change) || base
}

/** How many choices narrow the list: each field value, plus the rating. */
export function chosenCount(query: CatalogQuery): number {
  return Object.values(query.fields).reduce((n, values) => n + values.length, 0) + (query.rating ? 1 : 0)
}
