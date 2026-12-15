import { describe, expect, it, vi } from 'vitest'
import { http, HttpResponse, mockApi } from '@/core/test/api'
import { catalogHandlers } from '@/core/modules/catalog/catalog.mocks'
import { parseCatalogQuery } from '@/core/modules/catalog'
import categories from '@/core/test/fixtures/categories.demo.json'
import type { Category } from '@/core'

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'https://api.test/api/v1'
  process.env.STOREFRONT_REVALIDATE_SECRET = 'test-secret-test-secret-test-secret-0001'
})
vi.mock('next/cache', () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }))

const { loadListing } = await import('./data')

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
    const listing = await loadListing('demo', 'ar', { category: null, query: q({ 'f.nope': '1', 'f.material': 'cotton' }) })
    expect(listing.dropped).toEqual(['nope'])
    expect(listing.query.fields).toEqual({ material: ['cotton'] })
    expect(listing.products.every((p) => p.custom_fields.material === 'cotton')).toBe(true)
  })

  it('retries without the keys a 422 names', async () => {
    server.use(
      http.get('*/storefront/products', ({ request }) =>
        new URL(request.url).searchParams.has('fields[size][]')
          ? failWith(422, { success: false, message: 'x', data: null, code: 'validation_failed', errors: { 'fields.size': ['not filterable'] } })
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
          ? failWith(422, { success: false, message: 'x', data: null, code: 'validation_failed', errors: { 'fields.size.0': ['unknown value'] } })
          : undefined,
      ),
      ...catalogHandlers,
    )
    const listing = await loadListing('demo', 'ar', { category: null, query: q({ 'f.size': 'M' }) })
    expect(listing.failed).toBe(false)
    expect(listing.dropped).toEqual(['size'])
  })

  it('keeps f.* when the filters fail', async () => {
    server.use(http.get('*/storefront/filters', () => HttpResponse.error()), ...catalogHandlers)
    const listing = await loadListing('demo', 'ar', { category: null, query: q({ 'f.material': 'linen' }) })
    expect(listing.filters).toBeNull()
    expect(listing.query.fields).toEqual({ material: ['linen'] })
    expect(listing.products.length).toBeGreaterThan(0)
    expect(listing.products.every((p) => p.custom_fields.material === 'linen')).toBe(true)
  })

  it('failed when the products fail', async () => {
    server.use(http.get('*/storefront/products', () => failWith(500, { success: false, message: 'x', data: null, code: 'server_error', errors: null })), ...catalogHandlers)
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
