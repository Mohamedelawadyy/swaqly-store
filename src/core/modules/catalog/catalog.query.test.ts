import { describe, expect, it } from 'vitest'
import type { StorefrontFilter } from '../../contract'
import { catalogHref, isFiltered, keepKnownFields, parseCatalogQuery, PER_PAGE, toProductsParams } from './catalog.query'

const filters: StorefrontFilter[] = [
  { key: 'material', type: 'select', label_text: 'الخامة', options: [{ value: 'cotton', label_text: 'قطن', count: 3 }] },
  { key: 'organic', type: 'boolean', label_text: 'قطن عضوي', options: [{ value: 'true', label_text: 'نعم', count: 1 }] },
]

const on = { reviews: true }

/** "?a=1&b=2" → searchParams-like record (repeated keys become arrays), as Next hands them over. */
function params(href: string): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {}
  for (const [k, v] of new URLSearchParams(href.replace(/^\?/, ''))) {
    const had = out[k]
    out[k] = had === undefined ? v : Array.isArray(had) ? [...had, v] : [had, v]
  }
  return out
}

describe('parseCatalogQuery', () => {
  it('round-trips a query through the URL', () => {
    const query = parseCatalogQuery(
      { q: 'قميص', sort: 'price_asc', rating: '4', page: '3', 'f.material': ['linen', 'cotton'], 'f.organic': 'true' },
      on,
    )
    expect(query).toEqual({ q: 'قميص', sort: 'price_asc', rating: 4, page: 3, fields: { material: ['cotton', 'linen'], organic: ['true'] } })
    expect(parseCatalogQuery(params(catalogHref(query, { page: 3 })), on)).toEqual(query)
  })

  it('sanitises bad values', () => {
    expect(parseCatalogQuery({ page: 'abc', sort: 'x', rating: '2' }, on)).toEqual({ q: '', sort: 'newest', rating: null, page: 1, fields: {} })
    expect(parseCatalogQuery({ page: '0' }, on).page).toBe(1)
    expect(parseCatalogQuery({ page: '-2' }, on).page).toBe(1)
    expect(parseCatalogQuery({ page: '2.5' }, on).page).toBe(1)
    expect(parseCatalogQuery({ q: 'x'.repeat(300) }, on).q).toHaveLength(100)
    expect(parseCatalogQuery({ q: '  شنطة  ' }, on).q).toBe('شنطة')
    expect(parseCatalogQuery({ 'f.': 'x', 'f.size': '' }, on).fields).toEqual({})
  })

  it('drops top_rated and rating when reviews are off', () => {
    expect(parseCatalogQuery({ sort: 'top_rated', rating: '4' }, { reviews: false })).toMatchObject({ sort: 'newest', rating: null })
  })

  it('keeps an unknown value of a known key', () => {
    const query = parseCatalogQuery({ 'f.material': 'nope' }, on)
    expect(keepKnownFields(query, filters).query.fields).toEqual({ material: ['nope'] })
  })
})

describe('keepKnownFields', () => {
  it('drops unknown keys and reports them', () => {
    const query = parseCatalogQuery({ 'f.material': 'cotton', 'f.nope': '1' }, on)
    const { query: kept, dropped } = keepKnownFields(query, filters)
    expect(kept.fields).toEqual({ material: ['cotton'] })
    expect(dropped).toEqual(['nope'])
  })

  it('keeps every key when the filters are unknown', () => {
    const query = parseCatalogQuery({ 'f.nope': '1' }, on)
    expect(keepKnownFields(query, null)).toEqual({ query, dropped: [] })
  })
})

describe('toProductsParams', () => {
  it('maps the query to the API', () => {
    const query = parseCatalogQuery({ q: 'shirt', 'f.material': ['cotton', 'linen'], 'f.organic': 'true', rating: '4', sort: 'price_desc', page: '2' }, on)
    expect(toProductsParams(query, { category: 'men', filters })).toEqual([
      ['search', 'shirt'],
      ['category', 'men'],
      ['fields[material][]', 'cotton'],
      ['fields[material][]', 'linen'],
      ['fields[organic]', '1'],
      ['min_rating', '4'],
      ['sort', 'price_desc'],
      ['page', '2'],
      ['per_page', String(PER_PAGE)],
    ])
  })

  it('omits the defaults', () => {
    expect(toProductsParams(parseCatalogQuery({}, on), { category: null, filters: null })).toEqual([['per_page', '24']])
  })

  it('sends a field of unknown type as a list', () => {
    const query = parseCatalogQuery({ 'f.organic': 'true' }, on)
    expect(toProductsParams(query, { category: null, filters: null })).toContainEqual(['fields[organic][]', 'true'])
  })
})

describe('catalogHref', () => {
  it('lists keys in a fixed order', () => {
    const query = parseCatalogQuery({ page: '2', sort: 'price_asc', rating: '4', 'f.size': 'M', 'f.material': 'cotton', q: 'a b' }, on)
    expect(catalogHref(query, { page: 2 })).toBe('?q=a+b&f.material=cotton&f.size=M&rating=4&sort=price_asc&page=2')
  })

  it('resets the page on a change and keeps q', () => {
    const query = parseCatalogQuery({ q: 'x', page: '4', 'f.material': 'cotton' }, on)
    expect(catalogHref(query, { fields: {} })).toBe('?q=x')
  })

  it('is empty for the plain page', () => {
    expect(catalogHref(parseCatalogQuery({}, on))).toBe('')
  })
})

describe('isFiltered', () => {
  it('anything beyond the plain page', () => {
    expect(isFiltered(parseCatalogQuery({}, on))).toBe(false)
    for (const p of [{ q: 'x' }, { 'f.size': 'M' }, { rating: '4' }, { sort: 'price_asc' }, { page: '2' }]) {
      expect(isFiltered(parseCatalogQuery(p, on))).toBe(true)
    }
  })
})
