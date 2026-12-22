import { http, HttpResponse, type HttpHandler } from 'msw'
import store from '@/core/test/fixtures/store.demo.json'
import theme from '@/core/test/fixtures/theme.demo.json'
import { apiUrl, fail, ok } from '../../mocks/http'
import { MOCK_DRAFT_PRIMARY, mockPreview } from '../../mocks/preview'

/**
 * The demo store's real answers (test/fixtures). Stores for the backend's error answers, on every storefront call
 * (README: store_not_found, store_unavailable, an outage):
 * - ghost-shop.test → 404 store_not_found
 * - closed-shop.test → 503 store_unavailable
 * - down-shop.test → network error
 * And holiday-shop.test: the demo store on holiday, not taking orders; resto-demo: the demo store as a restaurant;
 * salon-demo: the demo store as a services business (bookings).
 * Listed first in mocks/handlers.ts, so they answer before any other module.
 */
const restaurant = { ...store, blueprint: 'restaurant' }
const salon = { ...store, blueprint: 'services' }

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

/** The theme a good preview token shows: the library draft, or a catalogue version's defaults. */
function previewTheme(kind: 'store_theme' | 'catalog_version') {
  if (kind === 'store_theme') {
    return {
      ...theme,
      settings: { ...theme.settings, color_primary: MOCK_DRAFT_PRIMARY },
      brand: { ...theme.brand, color_primary: { ...theme.brand.color_primary, value: MOCK_DRAFT_PRIMARY } },
      preview: true,
      preview_kind: kind,
    }
  }
  return {
    ...theme,
    store_theme_id: null,
    version: { ...theme.version, version: '2.0.0' },
    settings_revision: null,
    revision: 0,
    published_at: null,
    preview: true,
    preview_kind: kind,
  }
}

export const storeHandlers: HttpHandler[] = [
  http.get(apiUrl('/*'), ({ request }) => {
    const slug = request.headers.get('X-Store')
    if (slug === 'ghost-shop.test') return fail(404, 'store_not_found')
    if (slug === 'closed-shop.test') return fail(503, 'store_unavailable')
    if (slug === 'down-shop.test') return HttpResponse.error()
    return undefined
  }),
  http.get(apiUrl('/store'), ({ request }) =>
    ok(
      { 'holiday-shop.test': onHoliday, 'resto-demo': restaurant, 'salon-demo': salon }[request.headers.get('X-Store') ?? ''] ?? store,
    ),
  ),
  http.get(apiUrl('/theme'), ({ request }) => {
    const preview = mockPreview(request)
    if (preview === null) return ok(theme)
    return 'refused' in preview ? preview.refused : ok(previewTheme(preview.kind))
  }),
]
