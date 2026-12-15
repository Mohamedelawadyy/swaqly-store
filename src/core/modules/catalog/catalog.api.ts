import { storefrontGet, type RequestContext } from '../../shared/http'
import type { Category, PageMeta, StorefrontFilter, StorefrontProduct } from './catalog.types'

/** The store's categories, as the backend orders them (inactive ones included: callers decide). */
export const getCategories = (ctx: RequestContext) => storefrontGet<Category[]>(ctx, '/storefront/categories').then((r) => r.data)

function readMeta(meta: unknown, count: number): PageMeta {
  const m = (typeof meta === 'object' && meta !== null ? meta : {}) as Partial<Record<keyof PageMeta, unknown>>
  const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
  return {
    current_page: num(m.current_page, 1),
    per_page: num(m.per_page, count),
    total: num(m.total, count),
    last_page: Math.max(1, num(m.last_page, 1)),
  }
}

/** GET /storefront/products with the pairs from toProductsParams (keys repeat). */
export async function listProducts(ctx: RequestContext, params: [string, string][]): Promise<{ items: StorefrontProduct[]; meta: PageMeta }> {
  const { data, meta } = await storefrontGet<StorefrontProduct[]>(ctx, '/storefront/products', params)
  const items = Array.isArray(data) ? data : []
  return { items, meta: readMeta(meta, items.length) }
}

/** GET /storefront/filters: every filterable field with its options and counts, in one category or the whole store. */
export const getFilters = (ctx: RequestContext, category: string | null) =>
  storefrontGet<StorefrontFilter[]>(ctx, '/storefront/filters', category ? { category } : undefined).then((r) =>
    Array.isArray(r.data) ? r.data : [],
  )
