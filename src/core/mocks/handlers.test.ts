import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { isProductEntity } from '../contract'
import { getCategories } from '../modules/catalog'
import { renderPath } from '../modules/pages'
import { getStore, getTheme } from '../modules/store'
import type { RequestContext } from '../shared/http'
import { server } from './server'

beforeAll(() => server.listen())
afterAll(() => server.close())
const ctx: RequestContext = { apiUrl: 'https://any.test/api/v1', store: 'demo', locale: 'ar' }

describe('dev mocks', () => {
  it('answer the demo store: profile, theme, categories and home page', async () => {
    expect((await getStore(ctx)).slug).toBe('demo')
    expect((await getTheme(ctx)).theme.key).toBe('souqly-basic')
    expect((await getCategories(ctx)).length).toBeGreaterThan(0)
    expect((await renderPath(ctx, '/')).type).toBe('index')
  })

  it('the three demo products answer type product; an unknown product or path is not found', async () => {
    for (const slug of ['white-cotton-shirt', 'basic-t-shirt', 'sold-out']) {
      const page = await renderPath(ctx, `/products/${slug}`)
      expect(page.type, slug).toBe('product')
      expect(isProductEntity(page.entity), slug).toBe(true)
    }
    expect((await renderPath(ctx, '/products/basic-t-shirt')).entity).toMatchObject({ slug: 'basic-t-shirt', variants: [] })
    expect((await renderPath(ctx, '/products/sold-out')).entity).toMatchObject({ in_stock: false })
    expect((await renderPath(ctx, '/categories/men')).type).toBe('category')
    expect((await renderPath(ctx, '/products/x')).http_status).toBe(404)
    expect((await renderPath(ctx, '/x')).http_status).toBe(404)
  })

  it('the error stores answer as the backend does', async () => {
    await expect(getTheme({ ...ctx, store: 'ghost-shop.test' })).rejects.toMatchObject({ status: 404, code: 'store_not_found' })
    await expect(getTheme({ ...ctx, store: 'closed-shop.test' })).rejects.toMatchObject({ status: 503, code: 'store_unavailable' })
    await expect(getTheme({ ...ctx, store: 'down-shop.test' })).rejects.toMatchObject({ status: 0, code: 'network' })
  })
})
