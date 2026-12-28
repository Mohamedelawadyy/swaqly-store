import { http, HttpResponse, type HttpHandler } from 'msw'
import { apiUrl, ok } from '../../mocks/http'
import order from '../../test/fixtures/order.demo.json'
import { mockQuote } from './mock-pricing'

/** The number that needs a code before the order goes through, and the code that works. */
export const MOCK_VERIFY_PHONE = '01000000009'
export const MOCK_OTP_CODE = '123456'
/** The phone the demo order (#10482) was placed with, for the lookup by number. */
export const MOCK_LOOKUP_PHONE = '01001234567'

const failWith = (status: number, code: string, message: string, errors: unknown) =>
  HttpResponse.json({ success: false, message, data: null, errors, code }, { status })

const region = (code: string, ar: string, en: string) => ({
  code,
  name: { ar, en },
  name_text: ar,
  served: 'flat',
  fee_amount: 5000,
  free_shipping: { mode: 'none', over_amount: 0 },
  eta: { mode: 'none', min: 0, max: 0 },
  cod: 'allowed',
  zone: { id: null, name: null, name_text: null },
})

/** The demo order as the number + phone lookup answers it. */
export function lookupOrder() {
  const address = order.shipping_address as Record<string, unknown> | null
  return {
    ...order,
    access: 'lookup',
    tracking_token: null,
    customer_name: null,
    customer_notes: null,
    shipping_address: address
      ? {
          ...address,
          city: null,
          area: null,
          street: null,
          building: null,
          notes: null,
          alternate_phone: null,
          national_address: null,
        }
      : null,
    items: order.items.map((item) => ({ ...item, inputs: null })),
  }
}

export const checkoutHandlers: HttpHandler[] = [
  http.post(apiUrl('/checkout/quote'), async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as Parameters<typeof mockQuote>[0]
    const answer = mockQuote(body, { signedIn: request.headers.get('authorization') === 'Bearer demo-session' })
    return HttpResponse.json(answer.body as Record<string, unknown>, { status: answer.status })
  }),

  http.post(apiUrl('/orders'), async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as {
      customer?: { phone?: string }
      phone_verification_token?: string | null
    }
    if (body.customer?.phone === MOCK_VERIFY_PHONE && !body.phone_verification_token) {
      return failWith(422, 'phone_verification_required', 'لازم نتأكد من رقمك', { phone: [MOCK_VERIFY_PHONE] })
    }
    return ok(order, 201)
  }),

  http.post(apiUrl('/otp/request'), () => ok({ expires_in: 300, resend_in: 60 })),

  // The bot check's token (reply §1.6): usable a second after it is issued, an hour, 5 requests.
  http.get(apiUrl('/checkout/form-token'), () => {
    const issued = Date.now()
    return ok({
      form_token: `ft-${issued}`,
      issued_at: new Date(issued).toISOString(),
      usable_from: new Date(issued + 1000).toISOString(),
      expires_at: new Date(issued + 3_600_000).toISOString(),
      max_uses: 5,
      mode: 'on',
      min_fill_seconds: 1,
      honeypot_field: 'website',
      turnstile: 'off',
    })
  }),

  http.post(apiUrl('/otp/verify'), async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { phone?: string; code?: string }
    if (body.code !== MOCK_OTP_CODE) return failWith(422, 'otp_invalid', 'الكود غلط', { attempts_left: 2 })
    const phone = `+20${(body.phone ?? '').replace(/^0/, '')}`
    const expires = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString()
    // The demo shopper's number (account.mocks.ts) has an account.
    return ok({
      verification_token: `proof-${phone}`,
      expires_at: expires,
      phone,
      has_account: phone === '+201001234567',
    })
  }),

  http.get(apiUrl('/orders/track/:token'), ({ params }) =>
    params.token === order.tracking_token ? ok(order) : failWith(404, 'not_found', 'مش موجود', null),
  ),

  // Read only since 14 December: no token, no name, notes or address lines (only region and country).
  http.get(apiUrl('/orders/:number'), ({ params, request }) => {
    const phone = (new URL(request.url).searchParams.get('phone') ?? '').replace(/^\+20/, '0')
    return params.number === String(order.number) && phone === MOCK_LOOKUP_PHONE
      ? ok(lookupOrder())
      : failWith(404, 'not_found', 'مش موجود', null)
  }),

  // Always 202 with no data, whether or not the order exists.
  http.post(apiUrl('/orders/:number/send-link'), () =>
    HttpResponse.json(
      {
        success: true,
        message: 'لو الرقم صح، الرابط في الطريق.',
        data: null,
        errors: null,
        code: 'tracking_link_requested',
      },
      { status: 202 },
    ),
  ),

  http.post(apiUrl('/orders/track/:token/:answer'), ({ params }) => {
    if (params.token !== order.tracking_token) return failWith(404, 'not_found', 'مش موجود', null)
    const confirmed = params.answer === 'confirm'
    return ok({
      outcome: confirmed ? 'confirmed' : 'declined',
      order: {
        ...order,
        status: confirmed ? 'confirmed' : 'cancelled',
        confirmation_status: confirmed ? 'confirmed' : 'declined',
        confirmation_answer_state: 'closed',
      },
    })
  }),

  http.get(apiUrl('/shipping/regions'), () =>
    ok({
      country: 'EG',
      mode: 'flat',
      regions: [
        region('EG-C', 'القاهرة', 'Cairo'),
        region('EG-GZ', 'الجيزة', 'Giza'),
        region('EG-ALX', 'الإسكندرية', 'Alexandria'),
      ],
    }),
  ),
]
