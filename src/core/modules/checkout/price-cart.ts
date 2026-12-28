import type { CartLine, QuoteLive } from '../../contract'
import type { ProductInputProblem } from '../../contract/curated'
import { itemKey, lineKey } from '../cart'
import type { QuoteRequest, QuoteResult } from './quote.api'

/*
 * Prices the cart, repairing it when the backend refuses the whole quote over one line or the coupon (spec §7).
 * Pure: it never touches storage. The caller saves `quantities` and shows `issues`.
 */

export type LineIssue =
  | { kind: 'unavailable' }
  | { kind: 'reduced'; to: number }
  /** 422 product_inputs_invalid: the line's answers were refused (backend reply 2026-12-25 §1.1); it is left out of the price. */
  | { kind: 'inputs'; problems: ProductInputProblem[] }
  /** 422 daily_limit_reached (backend reply 2026-12-25 §5.2): none of a daily menu's portions left that day, or the day is closed. */
  | { kind: 'today_out'; closed: boolean }
  /** 422 item_quantity_above_store_limit (reply §1.6): the store takes at most `limit` of one product or option in a cart. */
  | { kind: 'store_limit'; to: number; limit: number }

/** A line the quote leaves out until the shopper acts: it cannot be bought now, or its answers were refused. */
export const isLeftOut = (issue: LineIssue | undefined) =>
  issue?.kind === 'unavailable' ||
  issue?.kind === 'inputs' ||
  issue?.kind === 'today_out' ||
  // The limit already taken by the item's other lines: this one waits until the shopper lowers them or removes it.
  (issue?.kind === 'store_limit' && issue.to === 0)

const INPUT_REASONS = new Set<ProductInputProblem['reason']>(['required', 'too_long', 'not_a_number', 'out_of_range', 'not_a_choice', 'unknown_field', 'invalid'])
export type CouponIssue = { code: string; message: string }
/** The friend's code was refused (referral_invalid): it was dropped and the cart priced without it. */
export type ReferralIssue = { message: string }

export type PricedCart =
  | {
      status: 'priced'
      quote: QuoteLive
      issues: Record<string, LineIssue>
      couponIssue: CouponIssue | null
      referralIssue: ReferralIssue | null
      quantities: Record<string, number>
    }
  | { status: 'all_unavailable'; issues: Record<string, LineIssue>; couponIssue: CouponIssue | null; referralIssue: ReferralIssue | null }
  | { status: 'winding_down'; message: string }
  /** message '' = nothing came back: the page words it. code: the refusal's, when there was one (booking_required …). */
  | { status: 'failed'; message: string; code?: string }
  | { status: 'empty' }

const COUPON_REFUSALS = new Set(['coupon_invalid', 'coupon_first_order_only', 'coupon_used_up_for_customer'])

const record = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null

export async function priceCart(
  lines: CartLine[],
  coupon: string | null,
  quote: (body: QuoteRequest) => Promise<QuoteResult>,
  /** A friend's code (spec 2026-12-17 §7): sent only when there is no coupon, dropped when refused. */
  referral: string | null = null,
): Promise<PricedCart> {
  if (lines.length === 0) return { status: 'empty' }

  const working = lines.map((l) => ({ ...l, variant_id: l.variant_id ?? null }))
  const issues: Record<string, LineIssue> = {}
  const quantities: Record<string, number> = {}
  let code = coupon
  let couponIssue: CouponIssue | null = null
  let friend = coupon ? null : referral
  let referralIssue: ReferralIssue | null = null

  const markUnavailable = (matches: (l: CartLine) => boolean) => {
    let changed = false
    for (const l of working) {
      const key = lineKey(l)
      if (matches(l) && !isLeftOut(issues[key])) {
        issues[key] = { kind: 'unavailable' }
        delete quantities[key]
        changed = true
      }
    }
    return changed
  }

  for (let round = 0; round < lines.length + 2; round++) {
    const items = working.filter((l) => !isLeftOut(issues[lineKey(l)]))
    if (items.length === 0) return { status: 'all_unavailable', issues, couponIssue, referralIssue }

    const result = await quote({ items, ...(code ? { coupon_code: code } : {}), ...(friend ? { referral_code: friend } : {}) })
    if (result.ok) return { status: 'priced', quote: result.quote, issues, couponIssue, referralIssue, quantities }
    if (result.code === 'store_winding_down') return { status: 'winding_down', message: result.message }

    const errors = record(result.errors)
    let changed = false
    if (result.code === 'referral_invalid' && friend) {
      referralIssue = { message: result.message }
      friend = null
      changed = true
    } else if (COUPON_REFUSALS.has(result.code) && code) {
      couponIssue = { code: result.code, message: result.message }
      code = null
      changed = true
    } else if (result.code === 'product_unavailable' && Array.isArray(errors?.product_ids)) {
      const ids = new Set(errors.product_ids.filter((id): id is string => typeof id === 'string'))
      changed = markUnavailable((l) => ids.has(l.product_id))
    } else if (result.code === 'variant_required' && typeof errors?.product_id === 'string') {
      const id = errors.product_id
      changed = markUnavailable((l) => l.product_id === id)
    } else if (result.code === 'product_inputs_invalid' && Array.isArray(errors?.items)) {
      // The problems name a product and variant, not one of its lines: every line of it is held back with them.
      const byItem = new Map<string, ProductInputProblem[]>()
      for (const raw of errors.items) {
        const p = record(raw)
        if (!p || typeof p.product_id !== 'string' || typeof p.key !== 'string') continue
        const reason = INPUT_REASONS.has(p.reason as ProductInputProblem['reason']) ? (p.reason as ProductInputProblem['reason']) : 'invalid'
        const problem: ProductInputProblem = {
          product_id: p.product_id,
          variant_id: typeof p.variant_id === 'string' ? p.variant_id : null,
          key: p.key,
          reason,
          ...(typeof p.max_length === 'number' ? { max_length: p.max_length } : {}),
          ...(typeof p.min_value === 'number' ? { min_value: p.min_value } : {}),
          ...(typeof p.max_value === 'number' ? { max_value: p.max_value } : {}),
        }
        const key = itemKey(problem)
        byItem.set(key, [...(byItem.get(key) ?? []), problem])
      }
      for (const l of working) {
        const problems = byItem.get(itemKey(l))
        const key = lineKey(l)
        if (!problems || isLeftOut(issues[key])) continue
        issues[key] = { kind: 'inputs', problems }
        delete quantities[key]
        changed = true
      }
    } else if (result.code === 'daily_limit_reached' && Array.isArray(errors?.items)) {
      // Portions are counted per product (every variant and answer together): what is left goes to its lines in order.
      for (const raw of errors.items) {
        const p = record(raw)
        if (!p || typeof p.product_id !== 'string') continue
        const id = p.product_id
        const open = p.status === 'open'
        let left = open && typeof p.left === 'number' ? Math.max(0, p.left) : 0
        for (const target of working) {
          const key = lineKey(target)
          if (target.product_id !== id || isLeftOut(issues[key])) continue
          if (left <= 0) {
            issues[key] = { kind: 'today_out', closed: p.status === 'closed' }
            delete quantities[key]
            changed = true
          } else if (target.quantity > left) {
            target.quantity = left
            issues[key] = { kind: 'reduced', to: left }
            quantities[key] = left
            left = 0
            changed = true
          } else {
            left -= target.quantity
          }
        }
      }
    } else if (result.code === 'item_quantity_above_store_limit' && Array.isArray(errors?.items)) {
      // The store's most of one product or option (lines summed): what the limit allows goes to its lines in order.
      const limit = typeof errors.limit === 'number' ? errors.limit : 0
      for (const raw of errors.items) {
        const over = record(raw)
        if (!over || typeof over.product_id !== 'string') continue
        const item = itemKey({ product_id: over.product_id, variant_id: typeof over.variant_id === 'string' ? over.variant_id : null })
        const cap = typeof over.available === 'number' ? over.available : limit
        let left = Math.max(1, cap)
        for (const target of working) {
          const key = lineKey(target)
          if (itemKey(target) !== item || isLeftOut(issues[key])) continue
          if (left <= 0) {
            issues[key] = { kind: 'store_limit', to: 0, limit: cap }
            delete quantities[key]
            changed = true
          } else if (target.quantity > left) {
            target.quantity = left
            issues[key] = { kind: 'store_limit', to: left, limit: cap }
            quantities[key] = left
            left = 0
            changed = true
          } else {
            left -= target.quantity
          }
        }
      }
    } else if (result.code === 'out_of_stock' && Array.isArray(errors?.items)) {
      for (const raw of errors.items) {
        const short = record(raw)
        if (!short || typeof short.product_id !== 'string' || typeof short.available !== 'number') continue
        const item = itemKey({
          product_id: short.product_id,
          variant_id: typeof short.variant_id === 'string' ? short.variant_id : null,
        })
        // Stock is counted across the lines of one product (different answers): what is left goes to them in order.
        let left = Math.max(0, short.available)
        for (const target of working) {
          const key = lineKey(target)
          if (itemKey(target) !== item || isLeftOut(issues[key])) continue
          if (left <= 0) {
            changed = markUnavailable((l) => lineKey(l) === key) || changed
          } else if (target.quantity > left) {
            target.quantity = left
            issues[key] = { kind: 'reduced', to: left }
            quantities[key] = left
            left = 0
            changed = true
          } else {
            left -= target.quantity
          }
        }
      }
    }
    if (!changed) return { status: 'failed', message: result.message, code: result.code }
  }
  return { status: 'failed', message: '' }
}
