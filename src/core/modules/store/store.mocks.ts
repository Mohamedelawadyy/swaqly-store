import { http, HttpResponse, type HttpHandler } from 'msw'
import store from '@/core/test/fixtures/store.demo.json'
import theme from '@/core/test/fixtures/theme.demo.json'
import { apiUrl, fail, ok } from '../../mocks/http'

/**
 * The demo store's real answers (test/fixtures). Stores for the backend's error answers, on every storefront call
 * (README: store_not_found, store_unavailable, an outage):
 * - ghost-shop.test → 404 store_not_found
 * - closed-shop.test → 503 store_unavailable
 * - down-shop.test → network error
 * And holiday-shop.test: the demo store on holiday, not taking orders.
 * Listed first in mocks/handlers.ts, so they answer before any other module.
 */
const onHoliday = {
  ...store,
  holiday: {
    ...store.holiday,
    active: true,
    stop_orders: true,
    until: '2026-12-31',
    message: { ar: 'راجعين بعد رأس السنة', en: 'Back after New Year' },
    message_text: 'راجعين بعد رأس السنة',
  },
}

export const storeHandlers: HttpHandler[] = [
  http.get(apiUrl('/*'), ({ request }) => {
    const slug = request.headers.get('X-Store')
    if (slug === 'ghost-shop.test') return fail(404, 'store_not_found')
    if (slug === 'closed-shop.test') return fail(503, 'store_unavailable')
    if (slug === 'down-shop.test') return HttpResponse.error()
    return undefined
  }),
  http.get(apiUrl('/store'), ({ request }) => ok(request.headers.get('X-Store') === 'holiday-shop.test' ? onHoliday : store)),
  http.get(apiUrl('/theme'), () => ok(theme)),
]
