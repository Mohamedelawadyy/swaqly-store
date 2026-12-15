import { describe, expect, it } from 'vitest'
import type { PublicOrder } from '@/core/contract/curated'
import type { CallResult } from '@/core/modules/checkout'
import order from '@/core/test/fixtures/order.demo.json'
import { nextStep } from './submit'

const fail = (status: number, code: string, errors: unknown = null, message = ''): CallResult<PublicOrder> => ({
  ok: false,
  status,
  code,
  message,
  errors,
})
const step = (result: CallResult<PublicOrder>) => nextStep(result, '0100 123 4567')

describe('nextStep', () => {
  it('201 and 200 are done', () => {
    const placed = order as unknown as PublicOrder
    expect(step({ ok: true, status: 201, data: placed })).toEqual({ kind: 'done', order: placed })
    expect(step({ ok: true, status: 200, data: placed })).toEqual({ kind: 'done', order: placed })
  })

  it('validation_failed goes to the fields', () => {
    expect(step(fail(422, 'validation_failed', { 'customer.name': ['مطلوب'], items: ['x'] }))).toEqual({
      kind: 'fields',
      byField: { name: 'مطلوب' },
      general: ['x'],
    })
  })

  it('phone_verification_required asks for the code, for the number the server names or the typed one', () => {
    expect(step(fail(422, 'phone_verification_required', { phone: ['+201000000009'] }))).toEqual({ kind: 'verify', phone: '+201000000009' })
    expect(step(fail(422, 'phone_verification_required'))).toEqual({ kind: 'verify', phone: '0100 123 4567' })
  })

  it('stock and coupon changes reprice', () => {
    expect(step(fail(422, 'out_of_stock', null, 'خلص'))).toEqual({ kind: 'reprice', message: 'خلص' })
    expect(step(fail(422, 'product_unavailable'))).toMatchObject({ kind: 'reprice' })
    expect(step(fail(422, 'coupon_first_order_only', null, 'لأول طلب بس'))).toEqual({ kind: 'coupon', message: 'لأول طلب بس' })
  })

  it('the key and the proof', () => {
    expect(step(fail(409, 'idempotency_key_reused'))).toEqual({ kind: 'new_key' })
    expect(step(fail(422, 'verification_expired'))).toEqual({ kind: 'proof_expired' })
  })

  it('the store refusing orders', () => {
    expect(step(fail(402, 'order_limit_reached', null, 'upgrade your plan'))).toEqual({ kind: 'stop', message: 'closedLimit' })
    expect(step(fail(409, 'store_on_holiday'))).toEqual({ kind: 'stop', message: 'holiday' })
    expect(step(fail(409, 'store_winding_down'))).toEqual({ kind: 'stop', message: 'windingDown' })
    expect(step(fail(422, 'order_not_accepted'))).toEqual({ kind: 'stop', message: 'notAccepted' })
    expect(step(fail(422, 'rejected'))).toEqual({ kind: 'stop', message: 'notAccepted' })
  })

  it('region and payment refusals', () => {
    expect(step(fail(422, 'shipping_region_invalid'))).toEqual({ kind: 'stop', message: 'regionInvalid' })
    expect(step(fail(422, 'shipping_region_not_served'))).toEqual({ kind: 'stop', message: 'regionNotServed' })
    expect(step(fail(422, 'payment_method_unavailable_in_zone'))).toEqual({ kind: 'stop', message: 'codNotInZone' })
  })

  it('too many, the network, and the rest', () => {
    expect(step(fail(429, 'too_many_requests'))).toEqual({ kind: 'stop', message: 'tooMany' })
    expect(step(fail(0, 'network'))).toEqual({ kind: 'retry' })
    expect(step(fail(422, 'something_new', null, 'حصلت مشكلة'))).toEqual({ kind: 'stop', message: 'generic', serverMessage: 'حصلت مشكلة' })
    expect(step(fail(400, 'something_new'))).toEqual({ kind: 'stop', message: 'generic' })
  })

  it('a server error or an unreadable success may have saved the order: retry with the same key', () => {
    expect(step(fail(502, 'http_error'))).toEqual({ kind: 'retry' })
    expect(step(fail(500, 'server_error', null, 'Server Error'))).toEqual({ kind: 'retry' })
    expect(step(fail(201, 'bad_answer'))).toEqual({ kind: 'retry' })
  })
})
