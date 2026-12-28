import type { CartLine, QuoteLive } from '../../contract'
import { isQuoteLive } from '../../contract/live-extensions'
import type { RequestContext } from '../../shared/http/request-context'
import { storefrontCall, type CallFailure } from './storefront-call'

/** POST /storefront/checkout/quote, from the browser. */

/**
 * shipping_address.region: the picked region (zones stores price shipping from it). use_credit: a signed-in shopper pays
 * what they can from store credit. referral_code: a friend's code (never with a coupon).
 */
export type QuoteRequest = {
  items: CartLine[]
  coupon_code?: string
  shipping_address?: { region: string }
  use_credit?: boolean
  referral_code?: string
  /** A menu store's delivery slot (its starts_at as listed): the portions are counted on its day. */
  slot_starts_at?: string
  /** One of the region's shipping methods (backend reply 2026-12-25 §5.1); left out, the zone's only method or own fee. */
  shipping_method_id?: string
}

export type QuoteFailure = CallFailure
export type QuoteResult = { ok: true; quote: QuoteLive } | QuoteFailure

/** sessionToken: a signed-in shopper's quote, so credit_balance comes back (spec 2026-12-17 §8). */
export async function fetchQuote(ctx: RequestContext, body: QuoteRequest, signal?: AbortSignal, sessionToken?: string | null): Promise<QuoteResult> {
  const payload: QuoteRequest = {
    items: body.items,
    ...(body.coupon_code ? { coupon_code: body.coupon_code } : {}),
    ...(body.shipping_address?.region ? { shipping_address: { region: body.shipping_address.region } } : {}),
    ...(body.use_credit ? { use_credit: true } : {}),
    ...(body.referral_code ? { referral_code: body.referral_code } : {}),
    ...(body.slot_starts_at ? { slot_starts_at: body.slot_starts_at } : {}),
    ...(body.shipping_method_id ? { shipping_method_id: body.shipping_method_id } : {}),
  }
  const headers = sessionToken ? { Authorization: `Bearer ${sessionToken}` } : undefined
  const result = await storefrontCall(ctx, 'POST', '/checkout/quote', { body: payload, signal, headers, accept: isQuoteLive })
  return result.ok ? { ok: true, quote: result.data } : result
}
