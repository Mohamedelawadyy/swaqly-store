import { describe, expect, it } from 'vitest'
import { API, ctx, http, HttpResponse, mockApi } from '@/core/test/api'
import quote from '@/core/test/fixtures/quote.demo.json'
import { checkoutHandlers } from './checkout.mocks'
import { fetchQuote } from './quote.api'

const server = mockApi()
const url = `${API}/storefront/checkout/quote`
const SHIRT = '01a20f95-7cdb-7cb8-8b9a-68a2364ee8f2'
const S = '01a20f95-7ce1-7b7c-837f-21a10e7ab98b'
const L = '01a20f95-7ce6-71eb-a4e9-c9fa2deb7ed0'
const two = [{ product_id: SHIRT, variant_id: S, quantity: 2 }]

const envelope = (data: unknown) => HttpResponse.json({ success: true, message: 'ok', data, errors: null, code: null })

describe('fetchQuote', () => {
  it('a signed-in shopper: the session, use_credit and the friend code go with the quote', async () => {
    let auth: string | null = null
    let body: Record<string, unknown> = {}
    server.use(
      http.post(url, async ({ request }) => {
        auth = request.headers.get('authorization')
        body = (await request.json()) as Record<string, unknown>
        return envelope(quote)
      }),
    )
    await fetchQuote(ctx, { items: two, use_credit: true, referral_code: 'FRIEND50' }, undefined, 'demo-session')
    expect(auth).toBe('Bearer demo-session')
    expect(body).toMatchObject({ use_credit: true, referral_code: 'FRIEND50' })
    await fetchQuote(ctx, { items: two })
    expect(auth).toBeNull()
    expect(body).not.toHaveProperty('use_credit')
    expect(body).not.toHaveProperty('referral_code')
  })

  it('the dev quote: credit for the demo session, FRIEND50 off, any other friend code refused', async () => {
    server.use(...checkoutHandlers)
    const credited = await fetchQuote(ctx, { items: two, use_credit: true }, undefined, 'demo-session')
    expect(credited).toMatchObject({ ok: true, quote: { credit_balance: 24000, credit_amount: 24000 } })
    if (credited.ok) expect(credited.quote.due_amount).toBe(credited.quote.total_amount - 24000)
    expect(await fetchQuote(ctx, { items: two })).toMatchObject({ ok: true, quote: { credit_balance: null, credit_amount: 0 } })
    const friend = await fetchQuote(ctx, { items: two, referral_code: 'FRIEND50' })
    expect(friend).toMatchObject({ ok: true, quote: { referral_code: 'FRIEND50', discount_amount: 5000 } })
    expect(await fetchQuote(ctx, { items: two, referral_code: 'NOPE1234' })).toMatchObject({ ok: false, status: 422, code: 'referral_invalid' })
  })

  it('posts the lines with the store, language and device headers', async () => {
    let headers: Headers | undefined
    let body: unknown
    server.use(
      http.post(url, async ({ request }) => {
        headers = request.headers
        body = await request.json()
        return envelope(quote)
      }),
    )
    await fetchQuote(ctx, { items: two })
    expect(headers?.get('x-store')).toBe('demo')
    expect(headers?.get('accept-language')).toBe('ar')
    expect(headers?.get('x-device-id')).toBe('device-0123456789abcdef')
    expect(headers?.get('content-type')).toBe('application/json')
    expect(body).toEqual({ items: two })
  })

  it('sends the region once the shopper picked one', async () => {
    let body: unknown
    server.use(
      http.post(url, async ({ request }) => {
        body = await request.json()
        return envelope(quote)
      }),
    )
    await fetchQuote(ctx, { items: two, shipping_address: { region: 'EG-GZ' } })
    expect(body).toEqual({ items: two, shipping_address: { region: 'EG-GZ' } })
  })

  it('a 200 is the quote', async () => {
    server.use(http.post(url, () => envelope(quote)))
    const result = await fetchQuote(ctx, { items: two })
    expect(result).toMatchObject({ ok: true, quote: { total_amount: 95000 } })
  })

  it('a 422 keeps its code, message and errors untouched', async () => {
    const errors = { items: [{ product_id: SHIRT, variant_id: L, name: 'قميص', requested: 1, available: 0 }] }
    server.use(
      http.post(url, () =>
        HttpResponse.json(
          { success: false, message: 'مفيش مخزون', data: null, errors, code: 'out_of_stock' },
          { status: 422 },
        ),
      ),
    )
    expect(await fetchQuote(ctx, { items: two })).toEqual({
      ok: false,
      status: 422,
      code: 'out_of_stock',
      message: 'مفيش مخزون',
      errors,
    })
  })

  it('nothing back is network', async () => {
    server.use(http.post(url, () => HttpResponse.error()))
    expect(await fetchQuote(ctx, { items: two })).toMatchObject({ ok: false, status: 0, code: 'network' })
  })

  it('an answer of the wrong shape is bad_answer', async () => {
    server.use(http.post(url, () => envelope({ foo: 1 })))
    expect(await fetchQuote(ctx, { items: two })).toMatchObject({ ok: false, code: 'bad_answer' })
  })
})

describe('checkoutHandlers', () => {
  it('prices from the demo product, with SAVE10 as 10%', async () => {
    server.use(...checkoutHandlers)
    const result = await fetchQuote(ctx, { items: two, coupon_code: 'SAVE10' })
    expect(result).toMatchObject({
      ok: true,
      quote: { subtotal_amount: 90000, discount_amount: 9000, coupon_code: 'SAVE10' },
    })
  })

  it('answers the failures the cart repairs', async () => {
    server.use(...checkoutHandlers)
    expect(await fetchQuote(ctx, { items: two, coupon_code: 'NOPE' })).toMatchObject({
      code: 'coupon_invalid',
      errors: { reason: 'not_found' },
    })
    expect(await fetchQuote(ctx, { items: [{ product_id: 'gone', variant_id: null, quantity: 1 }] })).toMatchObject({
      code: 'product_unavailable',
      errors: { product_ids: ['gone'] },
    })
    expect(await fetchQuote(ctx, { items: [{ product_id: SHIRT, variant_id: L, quantity: 1 }] })).toMatchObject({
      code: 'out_of_stock',
      errors: { items: [{ variant_id: L, available: 0 }] },
    })
    expect(await fetchQuote(ctx, { items: [{ product_id: SHIRT, variant_id: S, quantity: 50 }] })).toMatchObject({
      code: 'out_of_stock',
      errors: { items: [{ variant_id: S, requested: 50, available: 11 }] },
    })
  })
})
