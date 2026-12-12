import { http, HttpResponse, type HttpHandler } from 'msw'
import store from '../../../test/fixtures/store.demo.json'
import theme from '../../../test/fixtures/theme.demo.json'
import { apiUrl, fail, ok } from '../../mocks/http'

/**
 * The demo store's real answers (test/fixtures). Stores for the backend's error answers, on every storefront call
 * (README: store_not_found, store_unavailable, an outage):
 * - ghost-shop.test → 404 store_not_found
 * - closed-shop.test → 503 store_unavailable
 * - down-shop.test → network error
 * Listed first in mocks/handlers.ts, so they answer before any other module.
 */
export const storeHandlers: HttpHandler[] = [
  http.get(apiUrl('/*'), ({ request }) => {
    const slug = request.headers.get('X-Store')
    if (slug === 'ghost-shop.test') return fail(404, 'store_not_found')
    if (slug === 'closed-shop.test') return fail(503, 'store_unavailable')
    if (slug === 'down-shop.test') return HttpResponse.error()
    return undefined
  }),
  http.get(apiUrl('/store'), () => ok(store)),
  http.get(apiUrl('/theme'), () => ok(theme)),
]
