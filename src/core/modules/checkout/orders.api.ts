import type { ConfirmationOutcome, PlaceOrderInput, PublicOrder } from '../../contract/curated'
import type { RequestContext } from '../../shared/http/request-context'
import { isObject, storefrontCall, type CallResult } from './storefront-call'

/** POST /storefront/orders and the tracking calls, from the browser (rate limits are per device and per IP). */

const isOrder = (value: unknown): value is PublicOrder =>
  isObject(value) && typeof value.number === 'number' && typeof value.tracking_token === 'string'

export type ConfirmationAnswer = { outcome: ConfirmationOutcome; order: PublicOrder }
const isAnswer = (value: unknown): value is ConfirmationAnswer =>
  isObject(value) && typeof value.outcome === 'string' && isOrder(value.order)

/**
 * One attempt = one key: send the same key again after a dropped connection and the backend answers the same order.
 * sessionToken: a signed-in shopper's order (name and phone from the account, no phone code).
 */
export function placeOrder(
  ctx: RequestContext,
  body: PlaceOrderInput,
  idempotencyKey: string,
  sessionToken?: string | null,
): Promise<CallResult<PublicOrder>> {
  const headers: Record<string, string> = { 'Idempotency-Key': idempotencyKey }
  if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`
  return storefrontCall(ctx, 'POST', '/orders', { body, headers, accept: isOrder })
}

export function trackOrder(ctx: RequestContext, token: string, signal?: AbortSignal): Promise<CallResult<PublicOrder>> {
  return storefrontCall(ctx, 'GET', `/orders/track/${encodeURIComponent(token)}`, { signal, accept: isOrder })
}

export function answerConfirmation(
  ctx: RequestContext,
  token: string,
  answer: 'confirm' | 'decline',
): Promise<CallResult<ConfirmationAnswer>> {
  return storefrontCall(ctx, 'POST', `/orders/track/${encodeURIComponent(token)}/${answer}`, { body: {}, accept: isAnswer })
}

/** For someone who lost the link: the order number and the phone it was placed with (5 tries a minute per device). */
export function findOrder(ctx: RequestContext, number: number, phone: string): Promise<CallResult<PublicOrder>> {
  return storefrontCall(ctx, 'GET', `/orders/${number}?phone=${encodeURIComponent(phone)}`, { accept: isOrder })
}
