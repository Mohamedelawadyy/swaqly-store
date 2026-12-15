import type { CartLine, QuoteLive } from '../../contract'
import { isQuoteLive } from '../../contract/live-extensions'
import type { RequestContext } from '../../shared/http/request-context'
import { storefrontCall, type CallFailure } from './storefront-call'

/** POST /storefront/checkout/quote, from the browser. */

/** shipping_address.region: the picked region (zones stores price shipping from it). */
export type QuoteRequest = { items: CartLine[]; coupon_code?: string; shipping_address?: { region: string } }

export type QuoteFailure = CallFailure
export type QuoteResult = { ok: true; quote: QuoteLive } | QuoteFailure

export async function fetchQuote(ctx: RequestContext, body: QuoteRequest, signal?: AbortSignal): Promise<QuoteResult> {
  const payload: QuoteRequest = {
    items: body.items,
    ...(body.coupon_code ? { coupon_code: body.coupon_code } : {}),
    ...(body.shipping_address?.region ? { shipping_address: { region: body.shipping_address.region } } : {}),
  }
  const result = await storefrontCall(ctx, 'POST', '/checkout/quote', { body: payload, signal, accept: isQuoteLive })
  return result.ok ? { ok: true, quote: result.data } : result
}
