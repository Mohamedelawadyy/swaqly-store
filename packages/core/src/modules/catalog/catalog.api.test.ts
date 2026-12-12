import { describe, expect, it } from 'vitest'
import { API, ctx, http, ok, mockApi } from '../../../test/api'
import categories from '../../../test/fixtures/categories.demo.json'
import { getCategories } from './catalog.api'

const server = mockApi()

describe('getCategories', () => {
  it('returns every category the backend sends, in its order', async () => {
    server.use(http.get(`${API}/storefront/categories`, () => ok(categories)))
    const result = await getCategories(ctx)
    expect(result.map((c) => c.id)).toEqual(categories.map((c) => c.id))
  })
})
