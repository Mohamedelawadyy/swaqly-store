import type { ConfirmationOutcome, PlaceOrderInput, PublicOrder, ShopperExchangeRequest } from '../../contract/curated'
import type { RequestContext } from '../../shared/http/request-context'
import { isObject, storefrontCall, type CallResult } from './storefront-call'

/** POST /storefront/orders and the tracking calls, from the browser (rate limits are per device and per IP). */

/** A tracking link's order has its token; the number + phone lookup's (access 'lookup', read only) has none. */
const isOrder = (value: unknown): value is PublicOrder =>
  isObject(value) &&
  typeof value.number === 'number' &&
  (typeof value.tracking_token === 'string' || value.access === 'lookup')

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
  return storefrontCall(ctx, 'POST', `/orders/track/${encodeURIComponent(token)}/${answer}`, {
    body: {},
    accept: isAnswer,
  })
}

export type ExchangeAnswer = { exchange_request: ShopperExchangeRequest; order: PublicOrder }
const isExchangeAnswer = (value: unknown): value is ExchangeAnswer =>
  isObject(value) && isObject(value.exchange_request) && isOrder(value.order)

/**
 * Take back an exchange request the store has not answered (backend reply 2026-12-25 §7.2).
 * 409 exchange_request_already_decided / exchange_request_expired: the store answered first, or its time ran out.
 */
export function withdrawExchangeRequest(ctx: RequestContext, token: string, requestId: string): Promise<CallResult<ExchangeAnswer>> {
  return storefrontCall(
    ctx,
    'POST',
    `/orders/track/${encodeURIComponent(token)}/exchange-requests/${encodeURIComponent(requestId)}/withdraw`,
    { body: {}, accept: isExchangeAnswer },
  )
}

/** For someone who lost the link: the order number and the phone it was placed with (5 tries a minute per device). */
export function findOrder(ctx: RequestContext, number: number, phone: string): Promise<CallResult<PublicOrder>> {
  return storefrontCall(ctx, 'GET', `/orders/${number}?phone=${encodeURIComponent(phone)}`, { accept: isOrder })
}

/**
 * The tracking link sent again, to the phone or email on the order (never to the phone typed). Always 202 with no data,
 * whether or not the order exists: show one neutral message. 429: too many (10 an hour); 422: the phone field.
 */
export function sendTrackingLink(ctx: RequestContext, number: number, phone: string): Promise<CallResult<null>> {
  return storefrontCall(ctx, 'POST', `/orders/${number}/send-link`, {
    body: { phone },
    accept: (_: unknown): _ is null => true,
  })
}
