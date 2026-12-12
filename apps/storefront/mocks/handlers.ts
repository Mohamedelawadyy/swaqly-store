import { http, HttpResponse } from 'msw'
import categories from '../../../packages/core/test/fixtures/categories.demo.json'
import render from '../../../packages/core/test/fixtures/render-index.demo.json'
import store from '../../../packages/core/test/fixtures/store.demo.json'
import theme from '../../../packages/core/test/fixtures/theme.demo.json'

const ok = (data: unknown, status = 200) => HttpResponse.json({ success: true, message: 'ok', data, errors: null, code: null }, { status })

/** The demo store's real answers (packages/core/test/fixtures), for working without a backend. */
const fail = (status: number, code: string) => HttpResponse.json({ success: false, message: code, data: null, errors: null, code }, { status })

/** Stores the e2e tests use for the backend's error answers (README: store_not_found, store_unavailable, an outage). */
const brokenStores = http.get('*/storefront/*', ({ request }) => {
  const store = request.headers.get('X-Store')
  if (store === 'ghost-shop.test') return fail(404, 'store_not_found')
  if (store === 'closed-shop.test') return fail(503, 'store_unavailable')
  if (store === 'down-shop.test') return HttpResponse.error()
  return undefined
})

export const handlers = [
  brokenStores,
  http.get('*/storefront/store', () => ok(store)),
  http.get('*/storefront/theme', () => ok(theme)),
  http.get('*/storefront/categories', () => ok(categories)),
  http.get('*/storefront/render', ({ request }) => {
    const path = new URL(request.url).searchParams.get('path')
    if (path === '/') return ok(render)
    // A product page: real in the backend, but this theme has no product template yet (M1).
    if (path?.startsWith('/products/')) return ok({ ...render, path, type: 'product', http_status: 200 })
    return ok({ ...render, path, type: 'not_found', http_status: 404, document: { schemaVersion: 1, sections: [] }, entity: null }, 404)
  }),
]
