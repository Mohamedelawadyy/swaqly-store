import type { StorefrontFilter } from '../../contract'

/**
 * The catalogue's state lives in the URL (spec §7): q, f.{key} (repeated), rating, sort, page. This module is the one
 * place that reads it, cleans it and turns it into the API's query, so a shared link always means the same list and a
 * hand-edited one never reaches the API as something it would refuse.
 */

export type CatalogSort = 'newest' | 'price_asc' | 'price_desc' | 'top_rated'

export interface CatalogQuery {
  q: string
  sort: CatalogSort
  rating: 4 | null
  /** Field key → chosen values, sorted; a key with no value is absent. */
  fields: Record<string, string[]>
  page: number
}

export const PER_PAGE = 24
const MAX_Q = 100
const FIELD_PREFIX = 'f.'
const SORTS: CatalogSort[] = ['price_asc', 'price_desc', 'top_rated']

type Params = Record<string, string | string[] | undefined>

const first = (value: string | string[] | undefined): string => (Array.isArray(value) ? (value[0] ?? '') : (value ?? ''))
const all = (value: string | string[] | undefined): string[] => (Array.isArray(value) ? value : value === undefined ? [] : [value])

export function parseCatalogQuery(params: Params, opts: { reviews: boolean }): CatalogQuery {
  const q = first(params.q).trim().slice(0, MAX_Q)
  const rawSort = first(params.sort) as CatalogSort
  const sort: CatalogSort = SORTS.includes(rawSort) && (rawSort !== 'top_rated' || opts.reviews) ? rawSort : 'newest'
  const rating = first(params.rating) === '4' && opts.reviews ? 4 : null
  const rawPage = first(params.page)
  const page = /^\d+$/.test(rawPage) && Number(rawPage) >= 1 ? Math.min(Number(rawPage), 10_000) : 1
  const fields: Record<string, string[]> = {}
  for (const [name, value] of Object.entries(params)) {
    if (!name.startsWith(FIELD_PREFIX)) continue
    const key = name.slice(FIELD_PREFIX.length)
    const values = [...new Set(all(value).map((v) => v.trim()).filter(Boolean))].sort()
    if (key && values.length > 0) fields[key] = values
  }
  return { q, sort, rating, fields: sortKeys(fields), page }
}

function sortKeys(fields: Record<string, string[]>): Record<string, string[]> {
  return Object.fromEntries(Object.keys(fields).sort().map((k) => [k, fields[k]!]))
}

/** Field keys the store does not filter by are dropped (the API would answer 422); with no filter list, all are kept. */
export function keepKnownFields(query: CatalogQuery, filters: StorefrontFilter[] | null): { query: CatalogQuery; dropped: string[] } {
  if (!filters) return { query, dropped: [] }
  const known = new Set(filters.map((f) => f.key))
  const dropped = Object.keys(query.fields).filter((k) => !known.has(k))
  if (dropped.length === 0) return { query, dropped }
  const fields = Object.fromEntries(Object.entries(query.fields).filter(([k]) => known.has(k)))
  return { query: { ...query, fields }, dropped }
}

/** GET /storefront/products query; keys repeat, so pairs. */
export function toProductsParams(
  query: CatalogQuery,
  opts: { category: string | null; filters: StorefrontFilter[] | null },
): [string, string][] {
  const out: [string, string][] = []
  if (query.q) out.push(['search', query.q])
  if (opts.category) out.push(['category', opts.category])
  for (const [key, values] of Object.entries(query.fields)) {
    const type = opts.filters?.find((f) => f.key === key)?.type
    if (type === 'boolean') {
      if (values.includes('true')) out.push([`fields[${key}]`, '1'])
      else if (values.includes('false')) out.push([`fields[${key}]`, '0'])
    } else {
      for (const value of values) out.push([`fields[${key}][]`, value])
    }
  }
  if (query.rating) out.push(['min_rating', String(query.rating)])
  if (query.sort !== 'newest') out.push(['sort', query.sort])
  if (query.page > 1) out.push(['page', String(query.page)])
  out.push(['per_page', String(PER_PAGE)])
  return out
}

/** "?…" in the fixed order q, f.*, rating, sort, page ("" for the plain page). A change resets page to 1 unless it sets it. */
export function catalogHref(query: CatalogQuery, change: Partial<CatalogQuery> = {}): string {
  const next: CatalogQuery = { ...query, page: 1, ...change }
  const search = new URLSearchParams()
  if (next.q) search.append('q', next.q)
  for (const key of Object.keys(next.fields).sort()) {
    for (const value of [...next.fields[key]!].sort()) search.append(`${FIELD_PREFIX}${key}`, value)
  }
  if (next.rating) search.append('rating', String(next.rating))
  if (next.sort !== 'newest') search.append('sort', next.sort)
  if (next.page > 1) search.append('page', String(next.page))
  const text = search.toString()
  return text ? `?${text}` : ''
}

export function isFiltered(query: CatalogQuery): boolean {
  return Boolean(query.q) || Object.keys(query.fields).length > 0 || query.rating !== null || query.sort !== 'newest' || query.page > 1
}
