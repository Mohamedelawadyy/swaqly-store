import type { CartLine, QuoteLive } from '../../contract'
import { lineKey } from '../cart/cart.store'
import type { QuoteRequest, QuoteResult } from './quote.api'

/*
 * Prices the cart, repairing it when the backend refuses the whole quote over one line or the coupon (spec §7).
 * Pure: it never touches storage. The caller saves `quantities` and shows `issues`.
 */

export type LineIssue = { kind: 'unavailable' } | { kind: 'reduced'; to: number }
export type CouponIssue = { code: string; message: string }

export type PricedCart =
  | {
      status: 'priced'
      quote: QuoteLive
      issues: Record<string, LineIssue>
      couponIssue: CouponIssue | null
      quantities: Record<string, number>
    }
  | { status: 'all_unavailable'; issues: Record<string, LineIssue>; couponIssue: CouponIssue | null }
  | { status: 'winding_down'; message: string }
  /** message '' = nothing came back: the page words it. */
  | { status: 'failed'; message: string }
  | { status: 'empty' }

const COUPON_REFUSALS = new Set(['coupon_invalid', 'coupon_first_order_only', 'coupon_used_up_for_customer'])

const record = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null

export async function priceCart(
  lines: CartLine[],
  coupon: string | null,
  quote: (body: QuoteRequest) => Promise<QuoteResult>,
): Promise<PricedCart> {
  if (lines.length === 0) return { status: 'empty' }

  const working = lines.map((l) => ({ ...l, variant_id: l.variant_id ?? null }))
  const issues: Record<string, LineIssue> = {}
  const quantities: Record<string, number> = {}
  let code = coupon
  let couponIssue: CouponIssue | null = null

  const markUnavailable = (matches: (l: CartLine) => boolean) => {
    let changed = false
    for (const l of working) {
      const key = lineKey(l)
      if (matches(l) && issues[key]?.kind !== 'unavailable') {
        issues[key] = { kind: 'unavailable' }
        delete quantities[key]
        changed = true
      }
    }
    return changed
  }

  for (let round = 0; round < lines.length + 2; round++) {
    const items = working.filter((l) => issues[lineKey(l)]?.kind !== 'unavailable')
    if (items.length === 0) return { status: 'all_unavailable', issues, couponIssue }

    const result = await quote({ items, ...(code ? { coupon_code: code } : {}) })
    if (result.ok) return { status: 'priced', quote: result.quote, issues, couponIssue, quantities }
    if (result.code === 'store_winding_down') return { status: 'winding_down', message: result.message }

    const errors = record(result.errors)
    let changed = false
    if (COUPON_REFUSALS.has(result.code) && code) {
      couponIssue = { code: result.code, message: result.message }
      code = null
      changed = true
    } else if (result.code === 'product_unavailable' && Array.isArray(errors?.product_ids)) {
      const ids = new Set(errors.product_ids.filter((id): id is string => typeof id === 'string'))
      changed = markUnavailable((l) => ids.has(l.product_id))
    } else if (result.code === 'variant_required' && typeof errors?.product_id === 'string') {
      const id = errors.product_id
      changed = markUnavailable((l) => l.product_id === id)
    } else if (result.code === 'out_of_stock' && Array.isArray(errors?.items)) {
      for (const raw of errors.items) {
        const short = record(raw)
        if (!short || typeof short.product_id !== 'string' || typeof short.available !== 'number') continue
        const key = lineKey({
          product_id: short.product_id,
          variant_id: typeof short.variant_id === 'string' ? short.variant_id : null,
        })
        const target = working.find((l) => lineKey(l) === key)
        if (!target) continue
        if (short.available <= 0) {
          changed = markUnavailable((l) => lineKey(l) === key) || changed
        } else if (target.quantity !== short.available) {
          target.quantity = short.available
          issues[key] = { kind: 'reduced', to: short.available }
          quantities[key] = short.available
          changed = true
        }
      }
    }
    if (!changed) return { status: 'failed', message: result.message }
  }
  return { status: 'failed', message: '' }
}
