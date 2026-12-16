import { http, HttpResponse, type HttpHandler } from 'msw'
import { apiUrl, ok } from '../../mocks/http'

/** A link for a shopper who gets marketing messages, and one for a shopper who already stopped them. */
export const MOCK_SUBSCRIBED_TOKEN = 'unsub-demo-on'
export const MOCK_UNSUBSCRIBED_TOKEN = 'unsub-demo-off'

const invalid = () =>
  HttpResponse.json({ success: false, message: 'الرابط ده مش صالح', data: null, errors: null, code: 'unsubscribe_link_invalid' }, { status: 404 })

const state = (on: boolean, at: string | null) => ({ marketing_consent: on, marketing_consent_source: 'shopper', marketing_consent_changed_at: at })

/** Stateless: the "on" link reads as on every time; stopping answers off (what the page shows next). */
export const marketingHandlers: HttpHandler[] = [
  http.get(apiUrl('/unsubscribe/:token'), ({ params }) => {
    if (params.token === MOCK_SUBSCRIBED_TOKEN) return ok(state(true, '2026-10-01T09:00:00Z'))
    if (params.token === MOCK_UNSUBSCRIBED_TOKEN) return ok(state(false, '2026-11-23T15:20:00Z'))
    return invalid()
  }),
  http.post(apiUrl('/unsubscribe/:token'), ({ params }) => {
    if (params.token === MOCK_SUBSCRIBED_TOKEN || params.token === MOCK_UNSUBSCRIBED_TOKEN) return ok(state(false, new Date().toISOString()))
    return invalid()
  }),
]
