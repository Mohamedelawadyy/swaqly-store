import type { Page, Request, Route } from '@playwright/test'
import order from '../src/core/test/fixtures/order.demo.json' with { type: 'json' }

/**
 * The checkout and the order page call the backend from the browser, which the server's MSW never sees: answer them
 * here, the way the dev mocks do (checkout.mocks.ts). 01000000009 needs a code; 123456 is the right one.
 */
export const VERIFY_PHONE = '01000000009'
export const OTP_CODE = '123456'
/** The phone the demo order (#10482) was placed with. */
export const LOOKUP_PHONE = '01001234567'

type Scripted = 'abort' | { status: number; body: unknown }
type Options = {
  /** Answers for the first order requests, in turn; after them, the usual answer. */
  orders?: Scripted[]
  /** Fields over the demo order, for the tracking page. */
  order?: Record<string, unknown>
}

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST' }
const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) })
const ok = (route: Route, data: unknown, status = 200) => json(route, status, { success: true, message: 'ok', data, errors: null, code: null })
const failWith = (route: Route, status: number, code: string, errors: unknown = null) =>
  json(route, status, { success: false, message: code, data: null, errors, code })

const region = (code: string, ar: string) => ({
  code,
  name: { ar, en: code },
  name_text: ar,
  served: 'flat',
  fee_amount: 5000,
  free_shipping: { mode: 'none', over_amount: 0 },
  eta: { mode: 'none', min: 0, max: 0 },
  cod: 'allowed',
  zone: { id: null, name: null, name_text: null },
})

/** Returns the order requests, to check what was sent. */
export async function mockOrders(page: Page, options: Options = {}): Promise<Request[]> {
  const sent: Request[] = []
  const tracked = { ...order, ...options.order }

  await page.route('**/storefront/orders', async (route) => {
    const request = route.request()
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    sent.push(request)
    const scripted = options.orders?.[sent.length - 1]
    if (scripted === 'abort') return route.abort('connectionreset')
    if (scripted) return json(route, scripted.status, scripted.body)
    const body = request.postDataJSON() as { customer?: { phone?: string }; phone_verification_token?: string }
    if (body.customer?.phone === VERIFY_PHONE && !body.phone_verification_token) {
      return failWith(route, 422, 'phone_verification_required', { phone: [VERIFY_PHONE] })
    }
    return ok(route, order, 201)
  })

  await page.route('**/storefront/otp/request', (route) =>
    route.request().method() === 'OPTIONS' ? route.fulfill({ status: 204, headers: cors }) : ok(route, { expires_in: 300, resend_in: 60 }),
  )
  await page.route('**/storefront/otp/verify', (route) => {
    const request = route.request()
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    const body = request.postDataJSON() as { phone: string; code: string }
    if (body.code !== OTP_CODE) return failWith(route, 422, 'otp_invalid', { attempts_left: 2 })
    const phone = `+20${body.phone.replace(/^0/, '')}`
    return ok(route, { verification_token: `proof-${phone}`, expires_at: '2099-01-01T00:00:00Z', phone, has_account: false })
  })

  await page.route('**/storefront/orders/track/**', (route) => {
    const request = route.request()
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    const [, token, answer] = new URL(request.url()).pathname.match(/\/orders\/track\/([^/]+)(?:\/(confirm|decline))?$/) ?? []
    if (token !== order.tracking_token) return failWith(route, 404, 'not_found')
    if (!answer) return ok(route, tracked)
    const confirmed = answer === 'confirm'
    return ok(route, {
      outcome: confirmed ? 'confirmed' : 'declined',
      order: { ...tracked, status: confirmed ? 'confirmed' : 'cancelled', confirmation_answer_state: 'closed' },
    })
  })

  // The lookup by number: the demo order with the phone it was placed with.
  await page.route(
    (url) => /\/storefront\/orders\/\d+$/.test(url.pathname),
    (route) => {
      const request = route.request()
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
      const url = new URL(request.url())
      const phone = (url.searchParams.get('phone') ?? '').replace(/^\+20/, '0')
      return url.pathname.endsWith(`/orders/${order.number}`) && phone === LOOKUP_PHONE ? ok(route, tracked) : failWith(route, 404, 'not_found')
    },
  )

  await page.route('**/storefront/shipping/regions', (route) =>
    ok(route, { country: 'EG', mode: 'flat', regions: [region('EG-C', 'القاهرة'), region('EG-GZ', 'الجيزة')] }),
  )
  return sent
}
