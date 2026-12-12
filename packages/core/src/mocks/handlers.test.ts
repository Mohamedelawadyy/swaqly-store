import { afterAll, beforeAll, describe, expect, it } from 'vitest'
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

  it('a product page answers type product; any other path is not found', async () => {
    expect((await renderPath(ctx, '/products/x')).type).toBe('product')
    expect((await renderPath(ctx, '/x')).http_status).toBe(404)
  })

  it('the error stores answer as the backend does', async () => {
    await expect(getTheme({ ...ctx, store: 'ghost-shop.test' })).rejects.toMatchObject({ status: 404, code: 'store_not_found' })
    await expect(getTheme({ ...ctx, store: 'closed-shop.test' })).rejects.toMatchObject({ status: 503, code: 'store_unavailable' })
    await expect(getTheme({ ...ctx, store: 'down-shop.test' })).rejects.toMatchObject({ status: 0, code: 'network' })
  })
})
