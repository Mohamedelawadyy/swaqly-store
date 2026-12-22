import { describe, expect, it, vi } from 'vitest'
import { http, HttpResponse, mockApi } from '@/core/test/api'
import { answerProducts, catalogHandlers } from '@/core/modules/catalog/catalog.mocks'
import { storeHandlers } from '@/core/modules/store/store.mocks'
import { catalogCategories, catalogProducts } from '@/core/test/fixtures/catalog-products'
import theme from '@/core/test/fixtures/theme.demo.json'
import { parseCatalogQuery } from '@/core/modules/catalog'
import categories from '@/core/test/fixtures/categories.demo.json'
import type { Category } from '@/core'

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'https://api.test/api/v1'
  process.env.STOREFRONT_REVALIDATE_SECRET = 'test-secret-test-secret-test-secret-0001'
})
vi.mock('next/cache', () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }))

const { loadListing, loadMenu, loadSitemapPaths } = await import('./data')

const server = mockApi()
const men = categories[0] as unknown as Category
const q = (params: Record<string, string | string[]>) => parseCatalogQuery(params, { reviews: true })
const failWith = (status: number, body: Record<string, unknown>) => HttpResponse.json(body as never, { status })

describe('loadListing', () => {
  it('lists a category with its filters', async () => {
    server.use(...catalogHandlers)
    const listing = await loadListing('demo', 'ar', { category: men, query: q({}) })
    expect(listing.failed).toBe(false)
    expect(listing.products.length).toBeGreaterThan(0)
    expect(listing.products.every((p) => ['men', 'men-shirts'].includes(p.category?.slug ?? ''))).toBe(true)
    expect(listing.filters?.map((f) => f.key)).toEqual(['material', 'organic', 'size'])
    expect(listing.meta.current_page).toBe(1)
  })

  it('drops unknown keys', async () => {
    server.use(...catalogHandlers)
    const listing = await loadListing('demo', 'ar', {
      category: null,
      query: q({ 'f.nope': '1', 'f.material': 'cotton' }),
    })
    expect(listing.dropped).toEqual(['nope'])
    expect(listing.query.fields).toEqual({ material: ['cotton'] })
    expect(listing.products.every((p) => p.custom_fields.material === 'cotton')).toBe(true)
  })

  it('retries without the keys a 422 names', async () => {
    server.use(
      http.get('*/storefront/products', ({ request }) =>
        new URL(request.url).searchParams.has('fields[size][]')
          ? failWith(422, {
              success: false,
              message: 'x',
              data: null,
              code: 'validation_failed',
              errors: { 'fields.size': ['not filterable'] },
            })
          : undefined,
      ),
      ...catalogHandlers,
    )
    const listing = await loadListing('demo', 'ar', { category: null, query: q({ 'f.size': 'M' }) })
    expect(listing.failed).toBe(false)
    expect(listing.dropped).toEqual(['size'])
    expect(listing.query.fields).toEqual({})
    expect(listing.products.length).toBeGreaterThan(0)
  })

  it('retries when the 422 names an item of the list (fields.size.0)', async () => {
    server.use(
      http.get('*/storefront/products', ({ request }) =>
        new URL(request.url).searchParams.has('fields[size][]')
          ? failWith(422, {
              success: false,
              message: 'x',
              data: null,
              code: 'validation_failed',
              errors: { 'fields.size.0': ['unknown value'] },
            })
          : undefined,
      ),
      ...catalogHandlers,
    )
    const listing = await loadListing('demo', 'ar', { category: null, query: q({ 'f.size': 'M' }) })
    expect(listing.failed).toBe(false)
    expect(listing.dropped).toEqual(['size'])
  })

  it('keeps f.* when the filters fail', async () => {
    server.use(
      http.get('*/storefront/filters', () => HttpResponse.error()),
      ...catalogHandlers,
    )
    const listing = await loadListing('demo', 'ar', { category: null, query: q({ 'f.material': 'linen' }) })
    expect(listing.filters).toBeNull()
    expect(listing.query.fields).toEqual({ material: ['linen'] })
    expect(listing.products.length).toBeGreaterThan(0)
    expect(listing.products.every((p) => p.custom_fields.material === 'linen')).toBe(true)
  })

  it('failed when the products fail', async () => {
    server.use(
      http.get('*/storefront/products', () =>
        failWith(500, { success: false, message: 'x', data: null, code: 'server_error', errors: null }),
      ),
      ...catalogHandlers,
    )
    const listing = await loadListing('demo', 'ar', { category: null, query: q({}) })
    expect(listing.failed).toBe(true)
    expect(listing.products).toEqual([])
  })

  it('a page beyond the last gives no products and the meta', async () => {
    server.use(...catalogHandlers)
    const listing = await loadListing('demo', 'ar', { category: null, query: q({ page: '99' }) })
    expect(listing.failed).toBe(false)
    expect(listing.products).toEqual([])
    expect(listing.meta.last_page).toBeLessThan(99)
  })
})

describe('loadSitemapPaths', () => {
  /** The products list a few at a time, so the loader has to walk every page. */
  const pagedProducts = (perPage: number, failOn?: number) =>
    http.get('*/storefront/products', ({ request }) => {
      const sp = new URL(request.url).searchParams
      if (failOn && sp.get('page') === String(failOn)) return HttpResponse.error()
      sp.set('per_page', String(perPage))
      const answer = answerProducts(sp)
      return HttpResponse.json(answer.body as never, { status: answer.status })
    })

  it('the home page, the active categories and every product, page after page', async () => {
    server.use(pagedProducts(7), ...catalogHandlers, ...storeHandlers)
    const loaded = await loadSitemapPaths('demo')
    if (!loaded.ok) throw new Error('not loaded')
    const paths = loaded.value
    expect(paths[0]).toBe('/')
    const active = catalogCategories.filter((c) => c.is_active).map((c) => `/categories/${c.slug}`)
    expect(paths.filter((p) => p.startsWith('/categories/'))).toEqual(active)
    const products = [...new Set(catalogProducts.map((p) => `/products/${p.slug}`))]
    expect(new Set(paths.filter((p) => p.startsWith('/products/')))).toEqual(new Set(products))
  })

  it('leaves out switched-off and archived categories', async () => {
    const off = { ...catalogCategories[0]!, slug: 'off', is_active: false }
    const archived = { ...catalogCategories[0]!, slug: 'gone', status: 'archived' }
    server.use(
      http.get('*/storefront/categories', () =>
        HttpResponse.json({ success: true, message: 'ok', data: [off, archived], errors: null, code: null }),
      ),
      ...catalogHandlers,
      ...storeHandlers,
    )
    const loaded = await loadSitemapPaths('demo')
    expect(loaded.ok && loaded.value.some((p) => p.includes('/categories/'))).toBe(false)
  })

  it('the free pages the published theme links to, and only published ones', async () => {
    const withPages = {
      ...theme,
      data: {
        ...theme.data,
        pages: {
          a: { id: 'a', slug: 'about-us', title: { ar: 'عنّا', en: 'About' }, status: 'published' },
          b: { id: 'b', slug: 'secret', title: { ar: 'س', en: 'S' }, status: 'draft' },
        },
      },
    }
    server.use(
      http.get('*/storefront/theme', () =>
        HttpResponse.json({ success: true, message: 'ok', data: withPages, errors: null, code: null }),
      ),
      ...catalogHandlers,
      ...storeHandlers,
    )
    const loaded = await loadSitemapPaths('demo')
    if (!loaded.ok) throw new Error('not loaded')
    expect(loaded.value).toContain('/pages/about-us')
    expect(loaded.value).not.toContain('/pages/secret')
  })

  it('a page of products failing fails the whole sitemap, never a partial one', async () => {
    server.use(pagedProducts(7, 2), ...catalogHandlers, ...storeHandlers)
    expect(await loadSitemapPaths('demo')).toEqual({ ok: false, problem: 'unavailable' })
  })

  it('an unknown store', async () => {
    server.use(...storeHandlers, ...catalogHandlers)
    expect(await loadSitemapPaths('ghost-shop.test')).toEqual({ ok: false, problem: 'store_not_found' })
  })
})

describe('loadMenu', () => {
  const paged = (failOn?: number) =>
    http.get('*/storefront/products', ({ request }) => {
      const sp = new URL(request.url).searchParams
      if (failOn && sp.get('page') === String(failOn)) return HttpResponse.error()
      sp.set('per_page', '5')
      const answer = answerProducts(sp)
      return HttpResponse.json(answer.body as never, { status: answer.status })
    })

  it('every product of the store, page after page, in the list order', async () => {
    server.use(paged(), ...catalogHandlers, ...storeHandlers)
    const loaded = await loadMenu('resto-demo', 'ar')
    if (!loaded.ok) throw new Error('not loaded')
    expect(loaded.value.length).toBeGreaterThan(5)
    expect(new Set(loaded.value.map((p) => p.slug))).toEqual(new Set(catalogProducts.map((p) => p.slug)))
  })

  it('any refusal fails the menu quietly (a 429 or 422 on a later page), not the page', async () => {
    server.use(
      http.get('*/storefront/products', ({ request }) =>
        new URL(request.url).searchParams.get('page') === '2'
          ? failWith(429, { success: false, message: 'slow down', data: null, errors: null, code: 'too_many_requests' })
          : (() => {
              const sp = new URL(request.url).searchParams
              sp.set('per_page', '5')
              const answer = answerProducts(sp)
              return HttpResponse.json(answer.body as never, { status: answer.status })
            })(),
      ),
      ...catalogHandlers,
      ...storeHandlers,
    )
    expect((await loadMenu('resto-demo', 'ar')).ok).toBe(false)
  })

  it('a failing page fails the whole menu', async () => {
    server.use(paged(2), ...catalogHandlers, ...storeHandlers)
    expect((await loadMenu('resto-demo', 'ar')).ok).toBe(false)
  })
})
