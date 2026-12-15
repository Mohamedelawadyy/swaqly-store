import { describe, expect, it } from 'vitest'
import { API, ctx, http, HttpResponse, ok, mockApi } from '@/core/test/api'
import categories from '@/core/test/fixtures/categories.demo.json'
import { getCategories, getFilters, listProducts } from './catalog.api'

const server = mockApi()

describe('getCategories', () => {
  it('returns every category the backend sends, in its order', async () => {
    server.use(http.get(`${API}/storefront/categories`, () => ok(categories)))
    const result = await getCategories(ctx)
    expect(result.map((c) => c.id)).toEqual(categories.map((c) => c.id))
  })
})

describe('listProducts', () => {
  it('returns items and meta, with repeated keys sent as they are', async () => {
    let seen = ''
    server.use(
      http.get(`${API}/storefront/products`, ({ request }) => {
        seen = new URL(request.url).search
        return HttpResponse.json({
          success: true, message: 'ok', data: [{ id: 'p1' }], errors: null, code: null,
          meta: { current_page: 2, per_page: 24, total: 25, last_page: 2 },
        })
      }),
    )
    const result = await listProducts(ctx, [['fields[material][]', 'cotton'], ['fields[material][]', 'linen'], ['page', '2']])
    expect(result.items.map((p) => p.id)).toEqual(['p1'])
    expect(result.meta).toEqual({ current_page: 2, per_page: 24, total: 25, last_page: 2 })
    expect(new URLSearchParams(seen).getAll('fields[material][]')).toEqual(['cotton', 'linen'])
  })
})

describe('getFilters', () => {
  it('by category, or for the whole store', async () => {
    const asked: (string | null)[] = []
    server.use(
      http.get(`${API}/storefront/filters`, ({ request }) => {
        asked.push(new URL(request.url).searchParams.get('category'))
        return ok([{ key: 'material', type: 'select', label_text: 'الخامة', options: [] }])
      }),
    )
    expect((await getFilters(ctx, 'men'))[0]!.key).toBe('material')
    await getFilters(ctx, null)
    expect(asked).toEqual(['men', null])
  })
})
