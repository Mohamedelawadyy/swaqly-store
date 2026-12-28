import { describe, expect, it } from 'vitest'
import type { CartLine } from '../../contract'
import quoteFixture from '@/core/test/fixtures/quote.demo.json'
import { priceCart } from './price-cart'
import type { QuoteRequest, QuoteResult } from './quote.api'

const quote = quoteFixture as unknown as Extract<QuoteResult, { ok: true }>['quote']
const OK: QuoteResult = { ok: true, quote }
const fail = (code: string, errors: unknown, message = 'رسالة السيرفر', status = 422): QuoteResult => ({
  ok: false,
  status,
  code,
  message,
  errors,
})

/** A fake quote that answers from a script and records every body it was sent. */
function scripted(...answers: QuoteResult[]) {
  const bodies: QuoteRequest[] = []
  const call = async (body: QuoteRequest) => {
    bodies.push(structuredClone(body))
    return answers[Math.min(bodies.length - 1, answers.length - 1)]!
  }
  return { call, bodies }
}

const line = (product_id: string, quantity = 1, variant_id: string | null = null): CartLine => ({
  product_id,
  variant_id,
  quantity,
})

describe('priceCart', () => {
  it('an empty cart asks nothing', async () => {
    const q = scripted(OK)
    expect(await priceCart([], null, q.call)).toEqual({ status: 'empty' })
    expect(q.bodies).toHaveLength(0)
  })

  it('prices in one call when all is well', async () => {
    const q = scripted(OK)
    const result = await priceCart([line('a', 2, 's')], null, q.call)
    expect(result).toEqual({ status: 'priced', quote, issues: {}, couponIssue: null, referralIssue: null, quantities: {} })
    expect(q.bodies).toEqual([{ items: [line('a', 2, 's')] }])
  })

  it('product_unavailable: leaves the line out and prices the rest', async () => {
    const q = scripted(fail('product_unavailable', { product_ids: ['b'] }), OK)
    const result = await priceCart([line('a'), line('b')], null, q.call)
    expect(q.bodies[1]).toEqual({ items: [line('a')] })
    expect(result).toMatchObject({ status: 'priced', issues: { 'b:': { kind: 'unavailable' } } })
  })

  it('out_of_stock with some left: lowers the quantity', async () => {
    const q = scripted(
      fail('out_of_stock', { items: [{ product_id: 'a', variant_id: 's', requested: 50, available: 11 }] }),
      OK,
    )
    const result = await priceCart([line('a', 50, 's')], null, q.call)
    expect(q.bodies[1]).toEqual({ items: [line('a', 11, 's')] })
    expect(result).toMatchObject({
      status: 'priced',
      issues: { 'a:s': { kind: 'reduced', to: 11 } },
      quantities: { 'a:s': 11 },
    })
  })

  it("item_quantity_above_store_limit: the store's limit spread over the option's lines, the rest held back", async () => {
    const withName = (name: string, quantity: number) => ({ ...line('a', quantity, 's'), inputs: { name } })
    const q = scripted(
      fail('item_quantity_above_store_limit', { limit: 4, items: [{ product_id: 'a', variant_id: 's', requested: 7, available: 4 }] }),
      OK,
    )
    const result = await priceCart([withName('x', 4), withName('y', 3), line('b')], null, q.call)
    expect(q.bodies[1]).toEqual({ items: [withName('x', 4), line('b')] })
    expect(result).toMatchObject({ status: 'priced', issues: { [`a:s:${JSON.stringify([['name', 'y']])}`]: { kind: 'store_limit', to: 0, limit: 4 } } })
  })

  it('out_of_stock with none left: the line is unavailable', async () => {
    const q = scripted(
      fail('out_of_stock', { items: [{ product_id: 'a', variant_id: 'l', requested: 1, available: 0 }] }),
      OK,
    )
    const result = await priceCart([line('a', 1, 'l'), line('b')], null, q.call)
    expect(q.bodies[1]).toEqual({ items: [line('b')] })
    expect(result).toMatchObject({ status: 'priced', issues: { 'a:l': { kind: 'unavailable' } } })
  })

  it('gives every bad line its turn, more than three', async () => {
    const q = scripted(
      fail('variant_required', { product_id: 'a' }),
      fail('variant_required', { product_id: 'b' }),
      fail('variant_required', { product_id: 'c' }),
      fail('variant_required', { product_id: 'd' }),
      OK,
    )
    const result = await priceCart(
      ['a', 'b', 'c', 'd', 'e'].map((id) => line(id)),
      null,
      q.call,
    )
    expect(q.bodies).toHaveLength(5)
    expect(q.bodies[4]).toEqual({ items: [line('e')] })
    expect(result.status).toBe('priced')
  })

  it('a refused coupon is dropped and its message kept', async () => {
    const q = scripted(fail('coupon_invalid', { reason: 'not_found' }, 'رمز الكوبون غير موجود.'), OK)
    const result = await priceCart([line('a')], 'NOPE', q.call)
    expect(q.bodies[0]).toEqual({ items: [line('a')], coupon_code: 'NOPE' })
    expect(q.bodies[1]).toEqual({ items: [line('a')] })
    expect(result).toMatchObject({
      status: 'priced',
      couponIssue: { code: 'coupon_invalid', message: 'رمز الكوبون غير موجود.' },
    })
  })

  it.each(['coupon_first_order_only', 'coupon_used_up_for_customer'])('%s is a refused coupon too', async (code) => {
    const q = scripted(fail(code, { reason: 'x' }), OK)
    expect(await priceCart([line('a')], 'X', q.call)).toMatchObject({ status: 'priced', couponIssue: { code } })
  })

  it('every line unavailable: never sends an empty cart', async () => {
    const q = scripted(fail('product_unavailable', { product_ids: ['a', 'b'] }))
    const result = await priceCart([line('a'), line('b')], 'SAVE10', q.call)
    expect(q.bodies).toHaveLength(1)
    expect(result).toEqual({
      status: 'all_unavailable',
      issues: { 'a:': { kind: 'unavailable' }, 'b:': { kind: 'unavailable' } },
      couponIssue: null,
      referralIssue: null,
    })
  })

  it('store_winding_down stops at once', async () => {
    const q = scripted(fail('store_winding_down', { store_status: 'winding_down' }, 'المتجر بيقفل', 409))
    expect(await priceCart([line('a')], null, q.call)).toEqual({ status: 'winding_down', message: 'المتجر بيقفل' })
    expect(q.bodies).toHaveLength(1)
  })

  it('a failure it cannot repair is failed, without a retry', async () => {
    const q = scripted(fail('validation_failed', { items: ['bad'] }, 'غلط'))
    expect(await priceCart([line('a')], null, q.call)).toEqual({ status: 'failed', message: 'غلط', code: 'validation_failed' })
    expect(q.bodies).toHaveLength(1)
  })

  it('stops when a round changes nothing', async () => {
    const same = fail(
      'out_of_stock',
      { items: [{ product_id: 'a', variant_id: null, requested: 11, available: 11 }] },
      'مخزون',
    )
    const q = scripted(
      fail('out_of_stock', { items: [{ product_id: 'a', variant_id: null, requested: 50, available: 11 }] }),
      same,
    )
    expect(await priceCart([line('a', 50)], null, q.call)).toEqual({ status: 'failed', message: 'مخزون', code: 'out_of_stock' })
    expect(q.bodies).toHaveLength(2)
  })

  it('errors of an unexpected shape change nothing, so it stops', async () => {
    const q = scripted(fail('product_unavailable', 'weird'))
    expect(await priceCart([line('a')], null, q.call)).toMatchObject({ status: 'failed' })
    expect(q.bodies).toHaveLength(1)
  })

  it('network failure is failed with no message, for the page to word', async () => {
    const q = scripted({ ok: false, status: 0, code: 'network', message: '', errors: null })
    expect(await priceCart([line('a')], null, q.call)).toEqual({ status: 'failed', message: '', code: 'network' })
  })

  it('a friend code goes with the quote when there is no coupon', async () => {
    const q = scripted(OK)
    const priced = await priceCart([line('a')], null, q.call, 'FRIEND50')
    expect(q.bodies[0]).toMatchObject({ referral_code: 'FRIEND50' })
    expect(priced).toMatchObject({ status: 'priced', referralIssue: null })
  })

  it('a coupon wins: the friend code is not sent with it', async () => {
    const q = scripted(OK)
    await priceCart([line('a')], 'SAVE10', q.call, 'FRIEND50')
    expect(q.bodies[0]).not.toHaveProperty('referral_code')
  })

  it('referral_invalid drops the code and prices again without it', async () => {
    const q = scripted(fail('referral_invalid', null, 'الكود مش شغال'), OK)
    const priced = await priceCart([line('a')], null, q.call, 'NOPE1234')
    expect(q.bodies).toHaveLength(2)
    expect(q.bodies[1]).not.toHaveProperty('referral_code')
    expect(priced).toMatchObject({ status: 'priced', referralIssue: { message: 'الكود مش شغال' } })
  })
})


describe('priceCart and the answers to a product', () => {
  const mug = (name: string, quantity = 1): CartLine => ({ product_id: 'mug', variant_id: null, quantity, inputs: { name } })

  it('refused answers: every line of that product is held back with the reasons, the rest priced', async () => {
    const q = scripted(
      fail('product_inputs_invalid', { items: [{ product_id: 'mug', variant_id: null, key: 'name', reason: 'too_long', max_length: 10 }] }),
      OK,
    )
    const result = await priceCart([mug('منى'), mug('سارة'), line('cup')], null, q.call)
    expect(result.status).toBe('priced')
    if (result.status !== 'priced') return
    expect(Object.values(result.issues)).toEqual([
      { kind: 'inputs', problems: [{ product_id: 'mug', variant_id: null, key: 'name', reason: 'too_long', max_length: 10 }] },
      { kind: 'inputs', problems: [{ product_id: 'mug', variant_id: null, key: 'name', reason: 'too_long', max_length: 10 }] },
    ])
    expect(q.bodies[1]!.items).toEqual([line('cup')])
  })

  it('an unknown reason reads as invalid', async () => {
    const q = scripted(fail('product_inputs_invalid', { items: [{ product_id: 'mug', variant_id: null, key: 'name', reason: 'new_reason' }] }), OK)
    const result = await priceCart([mug('منى'), line('cup')], null, q.call)
    if (result.status !== 'priced') throw new Error(result.status)
    expect(Object.values(result.issues)[0]).toMatchObject({ kind: 'inputs', problems: [{ reason: 'invalid' }] })
  })

  it('stock short across lines of one product: what is left goes to them in order', async () => {
    const q = scripted(fail('out_of_stock', { items: [{ product_id: 'mug', variant_id: null, available: 3 }] }), OK)
    const result = await priceCart([mug('منى', 2), mug('سارة', 2), mug('علا', 1)], null, q.call)
    if (result.status !== 'priced') throw new Error(result.status)
    expect(Object.values(result.issues)).toEqual([{ kind: 'reduced', to: 1 }, { kind: 'unavailable' }])
    expect(q.bodies[1]!.items).toEqual([mug('منى', 2), mug('سارة', 1)])
  })
})

describe("priceCart and a daily menu's portions", () => {
  it('none left that day: every line of the product held back; a closed day says so', async () => {
    const q = scripted(
      fail('daily_limit_reached', {
        date: '2026-12-26',
        items: [
          { product_id: 'kofta', name: 'كفتة', requested: 2, left: 0, status: 'sold_out' },
          { product_id: 'soup', name: 'شوربة', requested: 1, left: 0, status: 'closed' },
        ],
      }),
      OK,
    )
    const result = await priceCart([line('kofta', 1, 'small'), line('kofta', 1, 'big'), line('soup'), line('bread')], null, q.call)
    if (result.status !== 'priced') throw new Error(result.status)
    expect(Object.values(result.issues)).toEqual([
      { kind: 'today_out', closed: false },
      { kind: 'today_out', closed: false },
      { kind: 'today_out', closed: true },
    ])
    expect(q.bodies[1]!.items).toEqual([line('bread')])
  })

  it('a few left: the lines are cut to them in order', async () => {
    const q = scripted(fail('daily_limit_reached', { date: '2026-12-26', items: [{ product_id: 'kofta', name: 'كفتة', requested: 4, left: 3, status: 'open' }] }), OK)
    const result = await priceCart([line('kofta', 2, 'small'), line('kofta', 2, 'big')], null, q.call)
    if (result.status !== 'priced') throw new Error(result.status)
    expect(Object.values(result.issues)).toEqual([{ kind: 'reduced', to: 1 }])
    expect(q.bodies[1]!.items).toEqual([line('kofta', 2, 'small'), line('kofta', 1, 'big')])
  })
})
