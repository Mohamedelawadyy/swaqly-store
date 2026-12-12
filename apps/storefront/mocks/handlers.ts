import { http, HttpResponse } from 'msw'
import categories from '../../../packages/core/test/fixtures/categories.demo.json'
import render from '../../../packages/core/test/fixtures/render-index.demo.json'
import store from '../../../packages/core/test/fixtures/store.demo.json'
import theme from '../../../packages/core/test/fixtures/theme.demo.json'

const ok = (data: unknown, status = 200) => HttpResponse.json({ success: true, message: 'ok', data, errors: null, code: null }, { status })

/** The demo store's real answers (packages/core/test/fixtures), for working without a backend. */
export const handlers = [
  http.get('*/storefront/store', () => ok(store)),
  http.get('*/storefront/theme', () => ok(theme)),
  http.get('*/storefront/categories', () => ok(categories)),
  http.get('*/storefront/render', ({ request }) => {
    const path = new URL(request.url).searchParams.get('path')
    if (path === '/') return ok(render)
    return ok({ ...render, path, type: 'not_found', http_status: 404, document: { schemaVersion: 1, sections: [] }, entity: null }, 404)
  }),
]
