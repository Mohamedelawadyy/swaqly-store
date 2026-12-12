import { http, type HttpHandler } from 'msw'
import render from '../../../test/fixtures/render-index.demo.json'
import { apiUrl, ok } from '../../mocks/http'

/**
 * GET /storefront/render: "/" is the demo home page; /products/* answers type product (real in the backend, but the
 * theme has no product template yet, M1); any other path is the backend's 404 page.
 */
export const pagesHandlers: HttpHandler[] = [
  http.get(apiUrl('/render'), ({ request }) => {
    const path = new URL(request.url).searchParams.get('path')
    if (path === '/') return ok(render)
    if (path?.startsWith('/products/')) return ok({ ...render, path, type: 'product', http_status: 200 })
    return ok({ ...render, path, type: 'not_found', http_status: 404, document: { schemaVersion: 1, sections: [] }, entity: null }, 404)
  }),
]
