import { describe, expect, it } from 'vitest'
import { API, ctx, http, HttpResponse, mockApi } from '@/core/test/api'
import order from '@/core/test/fixtures/order.demo.json'
import { checkoutHandlers, MOCK_LOOKUP_PHONE } from './checkout.mocks'
import { answerConfirmation, findOrder, placeOrder, trackOrder } from './orders.api'
import { fetchRegions } from './regions.api'

const server = mockApi()
const ORDERS = `${API}/storefront/orders`
const items = [{ product_id: 'p1', variant_id: null, quantity: 1 }]
const body = { items, customer: { name: 'منى', phone: '01001234567' }, payment_method: 'cod' as const }

describe('placeOrder', () => {
  it('sends the attempt key and the device, and a 201 is the order', async () => {
    let headers: Headers | undefined
    server.use(
      http.post(ORDERS, ({ request }) => {
        headers = request.headers
        return HttpResponse.json({ success: true, message: 'ok', data: order, errors: null, code: null }, { status: 201 })
      }),
    )
    const result = await placeOrder(ctx, body, 'key-1')
    expect(headers?.get('idempotency-key')).toBe('key-1')
    expect(headers?.get('x-device-id')).toBe('device-0123456789abcdef')
    expect(headers?.get('x-store')).toBe('demo')
    expect(result).toMatchObject({ ok: true, status: 201, data: { number: 10482 } })
  })

  it('a 422 keeps its code and errors', async () => {
    server.use(...checkoutHandlers)
    const result = await placeOrder(ctx, { ...body, customer: { name: 'منى', phone: '01000000009' } }, 'key-2')
    expect(result).toMatchObject({ ok: false, status: 422, code: 'phone_verification_required', errors: { phone: [expect.any(String)] } })
  })

  it('the mock places the order once the phone is verified', async () => {
    server.use(...checkoutHandlers)
    const result = await placeOrder(ctx, { ...body, customer: { name: 'منى', phone: '01000000009' }, phone_verification_token: 't' }, 'k')
    expect(result).toMatchObject({ ok: true, status: 201 })
  })

  it('a fetch that throws is network', async () => {
    server.use(http.post(ORDERS, () => HttpResponse.error()))
    expect(await placeOrder(ctx, body, 'key-3')).toMatchObject({ ok: false, status: 0, code: 'network' })
  })

  it('a 200 without an order number is bad_answer', async () => {
    server.use(http.post(ORDERS, () => HttpResponse.json({ success: true, data: { foo: 1 } })))
    expect(await placeOrder(ctx, body, 'key-4')).toMatchObject({ ok: false, code: 'bad_answer' })
  })
})

describe('trackOrder', () => {
  it('finds the demo order and nothing else', async () => {
    server.use(...checkoutHandlers)
    expect(await trackOrder(ctx, 'demo-token')).toMatchObject({ ok: true, data: { number: 10482 } })
    expect(await trackOrder(ctx, 'nope')).toMatchObject({ ok: false, status: 404, code: 'not_found' })
  })
})

describe('answerConfirmation', () => {
  it('returns the outcome and the order', async () => {
    server.use(...checkoutHandlers)
    expect(await answerConfirmation(ctx, 'demo-token', 'decline')).toMatchObject({
      ok: true,
      data: { outcome: 'declined', order: { number: 10482 } },
    })
  })
})

describe('fetchRegions', () => {
  it('reads the demo regions', async () => {
    server.use(...checkoutHandlers)
    const result = await fetchRegions(ctx)
    expect(result).toMatchObject({ ok: true, data: { mode: 'flat' } })
    expect(result.ok && result.data.regions.length).toBeGreaterThan(0)
  })
})

describe('findOrder', () => {
  it('asks by number and phone, from this device, and answers the order', async () => {
    let url: URL | undefined
    let headers: Headers | undefined
    server.use(
      http.get(`${ORDERS}/:number`, ({ request }) => {
        url = new URL(request.url)
        headers = request.headers
        return HttpResponse.json({ success: true, message: 'ok', data: order, errors: null, code: null })
      }),
    )
    const result = await findOrder(ctx, 10482, '+201001234567')
    expect(url?.pathname).toBe('/api/v1/storefront/orders/10482')
    expect(url?.searchParams.get('phone')).toBe('+201001234567')
    expect(headers?.get('x-device-id')).toBe('device-0123456789abcdef')
    expect(result).toMatchObject({ ok: true, data: { tracking_token: 'demo-token' } })
  })

  it('the mock finds the demo order only with its phone', async () => {
    server.use(...checkoutHandlers)
    expect(await findOrder(ctx, 10482, MOCK_LOOKUP_PHONE)).toMatchObject({ ok: true })
    expect(await findOrder(ctx, 10482, '01009999999')).toMatchObject({ ok: false, status: 404 })
    expect(await findOrder(ctx, 999, MOCK_LOOKUP_PHONE)).toMatchObject({ ok: false, status: 404 })
  })
})
