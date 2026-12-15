import { http, HttpResponse, type HttpHandler } from 'msw'
import type { StorefrontFilter, StorefrontProduct } from '../../contract'
import { catalogCategories, catalogProducts } from '@/core/test/fixtures/catalog-products'
import { apiUrl, ok } from '../../mocks/http'

const labels: Record<string, { label: string; values: Record<string, string> }> = {
  material: { label: 'الخامة', values: { cotton: 'قطن', linen: 'كتان', wool: 'صوف' } },
  organic: { label: 'قطن عضوي', values: { true: 'نعم', false: 'لا' } },
  size: { label: 'المقاس', values: { S: 'S', M: 'M', L: 'L', XL: 'XL' } },
}
const types: Record<string, StorefrontFilter['type']> = { material: 'select', organic: 'boolean', size: 'multiselect' }

/** A category and every category under it (the API's `category` covers the branch). */
function branch(slug: string): Set<string> {
  const root = catalogCategories.find((c) => c.slug === slug)
  if (!root) return new Set()
  const ids = new Set([root.id])
  for (let grew = true; grew; ) {
    grew = false
    for (const c of catalogCategories) {
      if (c.parent_id && ids.has(c.parent_id) && !ids.has(c.id)) {
        ids.add(c.id)
        grew = true
      }
    }
  }
  return new Set(catalogCategories.filter((c) => ids.has(c.id)).map((c) => c.slug))
}

const valuesOf = (p: StorefrontProduct, key: string): string[] => {
  const v = (p.custom_fields as Record<string, unknown>)[key]
  return Array.isArray(v) ? v.map(String) : v === undefined || v === null ? [] : [String(v)]
}

function inCategory(products: StorefrontProduct[], category: string | null) {
  if (!category) return products
  const slugs = branch(category)
  return products.filter((p) => p.category && slugs.has(p.category.slug))
}

function filtersFor(products: StorefrontProduct[]): StorefrontFilter[] {
  return Object.keys(labels).map((key) => {
    const counts = new Map<string, number>()
    for (const p of products) for (const v of valuesOf(p, key)) counts.set(v, (counts.get(v) ?? 0) + 1)
    const options = Object.entries(labels[key]!.values)
      .filter(([value]) => (counts.get(value) ?? 0) > 0)
      .map(([value, label_text]) => ({ value, label_text, count: counts.get(value)! }))
    return { key, type: types[key]!, label_text: labels[key]!.label, options }
  })
}

/**
 * GET /storefront/products from the demo catalogue: category (with its branch), search, fields (lists OR, fields AND,
 * booleans "1"/"0"), min_rating, sort (sold-out last on newest) and paging; a field the filters do not list is a 422.
 * Shared by MSW and the e2e tests' browser routes.
 */
export function answerProducts(sp: URLSearchParams): { status: number; body: Record<string, unknown> } {
  let list = inCategory(catalogProducts, sp.get('category'))
  const search = sp.get('search')?.trim().toLowerCase()
  if (search) list = list.filter((p) => p.name.toLowerCase().includes(search) || p.slug.includes(search))
  const wanted = new Map<string, string[]>()
  for (const [name, value] of sp) {
    const m = /^fields\[([^\]]+)\](\[\])?$/.exec(name)
    if (!m) continue
    const key = m[1]!
    if (!labels[key]) {
      return {
        status: 422,
        body: { success: false, message: 'The given data was invalid.', data: null, code: 'validation_failed', errors: { [`fields.${key}`]: ['not filterable'] } },
      }
    }
    const v = types[key] === 'boolean' ? (value === '1' || value === 'true' ? 'true' : 'false') : value
    wanted.set(key, [...(wanted.get(key) ?? []), v])
  }
  for (const [key, values] of wanted) list = list.filter((p) => valuesOf(p, key).some((v) => values.includes(v)))
  const minRating = Number(sp.get('min_rating') ?? 0)
  if (minRating) list = list.filter((p) => (p.rating?.count ?? 0) > 0 && (p.rating?.average ?? 0) >= minRating)
  const sort = sp.get('sort') ?? 'newest'
  list = [...list]
  if (sort === 'price_asc') list.sort((a, b) => a.price.amount - b.price.amount)
  else if (sort === 'price_desc') list.sort((a, b) => b.price.amount - a.price.amount)
  else if (sort === 'top_rated') {
    list.sort((a, b) => (b.rating?.average ?? -1) - (a.rating?.average ?? -1) || (b.rating?.count ?? 0) - (a.rating?.count ?? 0))
  } else list.sort((a, b) => Number(b.in_stock) - Number(a.in_stock))
  const perPage = Math.min(60, Math.max(1, Number(sp.get('per_page') ?? 24) || 24))
  const page = Math.max(1, Number(sp.get('page') ?? 1) || 1)
  const lastPage = Math.max(1, Math.ceil(list.length / perPage))
  return {
    status: 200,
    body: {
      success: true,
      message: 'ok',
      data: list.slice((page - 1) * perPage, page * perPage),
      errors: null,
      code: null,
      meta: { current_page: page, per_page: perPage, total: list.length, last_page: lastPage },
    },
  }
}

/**
 * The demo store's categories (test/fixtures, plus the child men-shirts), and a small catalogue for the listing pages:
 * GET /storefront/products honours category (with its branch), search, fields (lists are OR, fields AND, booleans
 * "1"/"0"), min_rating, sort (sold-out last on newest) and paging; a field the filters do not list answers 422.
 */
export const catalogHandlers: HttpHandler[] = [
  http.get(apiUrl('/categories'), () => ok(catalogCategories)),
  http.get(apiUrl('/filters'), ({ request }) => ok(filtersFor(inCategory(catalogProducts, new URL(request.url).searchParams.get('category'))))),
  http.get(apiUrl('/products'), ({ request }) => {
    const answer = answerProducts(new URL(request.url).searchParams)
    return HttpResponse.json(answer.body, { status: answer.status })
  }),
]
