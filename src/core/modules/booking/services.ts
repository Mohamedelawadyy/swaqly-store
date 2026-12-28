import type { BookingAvailability, BookingDates, BookingRescheduleInput, PublicOrder } from '../../contract/curated'
import type { RequestContext } from '../../shared/http/request-context'
import { isObject, storefrontCall, type CallResult } from '../checkout'

/*
 * Booking a service on the storefront (backend reply 2026-12-25 §6, business-types §66.2): the days (open, full or
 * closed), then a day's starts (only available ones can be taken), then the line carries booking { starts_at, resource_id? }
 * with starts_at exactly as listed. The starts come back in UTC: they are shown on the answer's time_zone.
 * 404 on either call: the product is not on sale or takes no booking now.
 */

type Query = { variant?: string | null; resource?: string | null; party?: number | null }

const params = (base: Record<string, string>, q: Query) => {
  const p = new URLSearchParams(base)
  if (q.variant) p.set('variant', q.variant)
  if (q.resource) p.set('resource', q.resource)
  if (q.party && q.party > 1) p.set('party', String(q.party))
  return p
}

const isDates = (v: unknown): v is BookingDates => isObject(v) && Array.isArray(v.dates)
const isAvailability = (v: unknown): v is BookingAvailability => isObject(v) && Array.isArray(v.starts) && typeof v.date === 'string'
const isOrder = (v: unknown): v is PublicOrder => isObject(v) && typeof v.number === 'number'

export function fetchServiceDates(ctx: RequestContext, productId: string, range: { from: string; to: string } & Query, signal?: AbortSignal): Promise<CallResult<BookingDates>> {
  const q = params({ from: range.from, to: range.to }, range)
  return storefrontCall(ctx, 'GET', `/services/${encodeURIComponent(productId)}/dates?${q}`, { signal, accept: isDates })
}

export function fetchServiceStarts(ctx: RequestContext, productId: string, date: string, query: Query = {}, signal?: AbortSignal): Promise<CallResult<BookingAvailability>> {
  const q = params({ date }, query)
  return storefrontCall(ctx, 'GET', `/services/${encodeURIComponent(productId)}/availability?${q}`, { signal, accept: isAvailability })
}

/**
 * Cancel a booking from its tracking link, only while PublicOrder.booking.can_cancel is true. Answers the order.
 * 409 booking_change_not_allowed (the store does not take changes by link) · booking_change_closed (the window ended).
 */
export function cancelBookingByLink(ctx: RequestContext, token: string): Promise<CallResult<PublicOrder>> {
  return storefrontCall(ctx, 'POST', `/orders/track/${encodeURIComponent(token)}/booking/cancel`, { body: {}, accept: isOrder })
}

/**
 * Move a booking from its tracking link, only while PublicOrder.booking.can_reschedule is true: the same service and party,
 * a new start from the same two calls. Answers the order. 409 booking_slot_taken · booking_reschedule_limit ·
 * booking_change_closed · booking_change_not_allowed.
 */
export function rescheduleBookingByLink(ctx: RequestContext, token: string, input: BookingRescheduleInput): Promise<CallResult<PublicOrder>> {
  return storefrontCall(ctx, 'POST', `/orders/track/${encodeURIComponent(token)}/booking/reschedule`, { body: input, accept: isOrder })
}

/** A start's wall time on the store's clock (the list answers in UTC). */
export function startTime(startsAt: string, timeZone: string, locale: string): string {
  const at = new Date(startsAt)
  if (Number.isNaN(at.getTime())) return startsAt
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { hour: 'numeric', minute: '2-digit', timeZone }).format(at)
}
