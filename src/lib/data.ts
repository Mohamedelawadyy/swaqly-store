import 'server-only'
import type {
  CatalogListing,
  CatalogQuery,
  Category,
  Locale,
  PageMeta,
  PublicStore,
  RequestContext,
  StorefrontFilter,
  StorefrontProduct,
  StorefrontRender,
  StorefrontTheme,
} from '@/core'
import { getCategories, getFilters, keepKnownFields, listProducts, toProductsParams } from '@/core/modules/catalog'
import { renderPath } from '@/core/modules/pages'
import { getStore, getTheme } from '@/core/modules/store'
import { cacheLife, cacheTag } from 'next/cache'
import { env } from '../env'
import { storeProblem, type StoreProblem } from './store-errors'

const ctx = (store: string, locale: Locale): RequestContext => ({ apiUrl: env.NEXT_PUBLIC_API_URL, store, locale })

/**
 * A store that cannot be shown comes back as a value, not an error: an error thrown inside 'use cache' reaches the page
 * stream even when the caller catches it. It is cached for seconds only, so a store that comes back shows at once and
 * a flood of unknown hosts costs one backend round per minute, not three calls a request.
 */
export type Loaded<T> = { ok: true; value: T } | { ok: false; problem: StoreProblem }

function failed(error: unknown): Loaded<never> {
  const problem = storeProblem(error) // anything else is a bug: rethrown
  cacheLife('seconds')
  return { ok: false, problem }
}

export interface StoreBundle {
  store: PublicStore
  theme: StorefrontTheme
  categories: Category[]
}

/**
 * What every page of a store needs, cached under the tags the backend gave (store:{id}, theme:{id}, …) so its signed
 * notification clears exactly this; `site:{host}` too, to clear one site by hand.
 */
export async function loadStoreBundle(store: string, locale: Locale): Promise<Loaded<StoreBundle>> {
  'use cache'
  cacheTag(`site:${store}`)
  const c = ctx(store, locale)
  let storeInfo: PublicStore, theme: StorefrontTheme, categories: Category[]
  try {
    ;[storeInfo, theme, categories] = await Promise.all([getStore(c), getTheme(c), getCategories(c)])
  } catch (error) {
    return failed(error)
  }
  cacheLife('hours')
  cacheTag(...theme.cache_tags, 'categories:top')
  return { ok: true, value: { store: storeInfo, theme, categories: categories.filter((x) => x.is_active) } }
}

/** One storefront path, cached under the tags its answer names (template, products, categories, grids…). */
export async function loadRender(store: string, locale: Locale, path: string): Promise<Loaded<StorefrontRender>> {
  'use cache'
  cacheTag(`site:${store}`)
  let render: StorefrontRender
  try {
    render = await renderPath(ctx(store, locale), path)
  } catch (error) {
    return failed(error)
  }
  cacheLife('hours')
  cacheTag(...render.cache_tags)
  return { ok: true, value: render }
}

/** The grid tag the backend sends when this list changes (spec §6): the category's branch, or the whole store. */
const gridTag = (category: { id: string } | null) => (category ? `grid:category:${category.id}` : 'grid:store')

/** null when the call failed: the page is drawn without the filter form, and f.* goes through unchecked. */
async function loadFilters(
  store: string,
  locale: Locale,
  category: { id: string; slug: string } | null,
): Promise<StorefrontFilter[] | null> {
  'use cache'
  cacheTag(`site:${store}`, gridTag(category))
  try {
    const filters = await getFilters(ctx(store, locale), category?.slug ?? null)
    cacheLife('hours')
    return filters
  } catch {
    cacheLife('seconds')
    return null
  }
}

type ProductsAnswer =
  | { ok: true; items: StorefrontProduct[]; meta: PageMeta }
  /** invalid: the field keys a 422 named (fields.{key}, or an item of it: fields.{key}.0); empty for any other failure. */
  | { ok: false; invalid: string[] }

async function loadProducts(
  store: string,
  locale: Locale,
  category: { id: string } | null,
  params: [string, string][],
  searching: boolean,
): Promise<ProductsAnswer> {
  'use cache'
  cacheTag(`site:${store}`, gridTag(category))
  try {
    const { items, meta } = await listProducts(ctx(store, locale), params)
    // Every search word is its own entry: kept minutes, not hours.
    cacheLife(searching ? 'minutes' : 'hours')
    return { ok: true, items, meta }
  } catch (error) {
    cacheLife('seconds')
    const e = error as { status?: unknown; errors?: unknown }
    const keys =
      e.status === 422 && typeof e.errors === 'object' && e.errors !== null
        ? Object.keys(e.errors).flatMap((k) => (k.startsWith('fields.') ? [k.split('.')[1] ?? ''] : []))
        : []
    return { ok: false, invalid: keys }
  }
}

/**
 * One catalogue page (spec §7, §9): the filters first (they say which keys exist and which are yes/no), then the
 * products. A 422 naming fields is retried once without them, so a hand-edited link never ends on an error page.
 */
export async function loadListing(
  store: string,
  locale: Locale,
  args: { category: Category | null; query: CatalogQuery },
): Promise<CatalogListing> {
  const category = args.category ? { id: args.category.id, slug: args.category.slug } : null
  const filters = await loadFilters(store, locale, category)
  const known = keepKnownFields(args.query, filters)
  let query = known.query
  const dropped = [...known.dropped]
  const fetchFor = (q: CatalogQuery) =>
    loadProducts(
      store,
      locale,
      category,
      toProductsParams(q, { category: category?.slug ?? null, filters }),
      Boolean(q.q),
    )
  let answer = await fetchFor(query)
  if (!answer.ok && answer.invalid.length > 0) {
    const refused = answer.invalid.filter((k) => k in query.fields)
    if (refused.length > 0) {
      query = {
        ...query,
        fields: Object.fromEntries(Object.entries(query.fields).filter(([k]) => !refused.includes(k))),
      }
      dropped.push(...refused)
      answer = await fetchFor(query)
    }
  }
  if (!answer.ok) {
    return {
      query,
      products: [],
      meta: { current_page: query.page, per_page: 0, total: 0, last_page: 1 },
      filters,
      dropped,
      failed: true,
    }
  }
  return { query, products: answer.items, meta: answer.meta, filters, dropped, failed: false }
}

/** GET /storefront/products' largest page. */
const SITEMAP_PAGE = 60

/**
 * Every public path of a store, for sitemap.xml: the home page, the active categories, every product (all pages of the
 * list) and the published free pages the theme links to (the API lists no pages). Any call failing fails the whole
 * list: a partial sitemap would tell search engines the missing pages are gone.
 */
export async function loadSitemapPaths(store: string): Promise<Loaded<string[]>> {
  'use cache'
  cacheTag(`site:${store}`, 'grid:store', 'categories:top')
  const c = ctx(store, 'ar')
  const paths = ['/']
  try {
    const [theme, categories] = await Promise.all([getTheme(c), getCategories(c)])
    cacheTag(...theme.cache_tags)
    for (const category of categories) {
      if (category.is_active && (category.status ?? 'active') === 'active') paths.push(`/categories/${category.slug}`)
    }
    for (let page = 1, last = 1; page <= last; page++) {
      const { items, meta } = await listProducts(c, [
        ['per_page', String(SITEMAP_PAGE)],
        ['page', String(page)],
      ])
      for (const product of items) paths.push(`/products/${product.slug}`)
      last = meta.last_page
    }
    for (const page of Object.values(theme.data?.pages ?? {})) {
      if (page.status === 'published') paths.push(`/pages/${page.slug}`)
    }
  } catch (error) {
    return failed(error)
  }
  cacheLife('hours')
  return { ok: true, value: [...new Set(paths)] }
}

/**
 * Every product of a restaurant's store, for its /menu page (spec 2026-12-22): all pages of the list, in its order.
 * Any page failing fails the whole menu: half a menu would read as items the restaurant no longer serves.
 */
export async function loadMenu(store: string, locale: Locale): Promise<Loaded<StorefrontProduct[]>> {
  'use cache'
  cacheTag(`site:${store}`, 'grid:store', 'categories:top')
  const c = ctx(store, locale)
  const products: StorefrontProduct[] = []
  try {
    for (let page = 1, last = 1; page <= last; page++) {
      const { items, meta } = await listProducts(c, [
        ['per_page', String(SITEMAP_PAGE)],
        ['page', String(page)],
      ])
      products.push(...items)
      last = meta.last_page
    }
  } catch {
    // Any refusal (an outage, a 429, a 422) shows the menu's own «try again», never an error page; kept seconds only.
    cacheLife('seconds')
    return { ok: false, problem: 'unavailable' }
  }
  cacheLife('hours')
  return { ok: true, value: products }
}
