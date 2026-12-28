import type { CartLine, PublicOrder, RentalDates, RentalExtensionQuote, RentalQuote, RentalTerms } from '../../contract/curated'
import type { RequestContext } from '../../shared/http/request-context'
import { isObject, storefrontCall, type CallResult } from '../checkout'

/*
 * Rentals on the storefront (backend reply 2026-12-25 §6, business-types §74.2): the month's open, full and closed days
 * (a hint), then the quote for the stretch (it decides), then the line carries booking { starts_at, ends_at }.
 * A stretch runs from its first date at the check-in time to its last date at the check-out time, on the store's clock.
 */

const pad = (n: number) => String(n).padStart(2, '0')

/** Minutes the zone is ahead of UTC at that instant (Cairo in winter: 120). */
export function offsetMinutes(at: Date, timeZone: string): number {
  const name =
    new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
      .formatToParts(at)
      .find((p) => p.type === 'timeZoneName')?.value ?? 'GMT'
  const m = /GMT([+-])(\d{1,2})(?::?(\d{2}))?/.exec(name)
  if (!m) return 0
  const minutes = Number(m[2]) * 60 + Number(m[3] ?? 0)
  return m[1] === '-' ? -minutes : minutes
}

/** A store-local date and HH:MM as an ISO-8601 instant with the zone's own offset that day, e.g. 2026-12-27T14:00:00+02:00. */
export function zonedInstant(date: string, time: string, timeZone: string): string {
  const [y, mo, d] = date.split('-').map(Number)
  const [h, mi] = time.split(':').map(Number)
  const wall = Date.UTC(y!, mo! - 1, d!, h!, mi!)
  let offset = offsetMinutes(new Date(wall), timeZone)
  // Near a clock change the first guess can sit on the other side of it: look again at the instant it gave.
  const again = offsetMinutes(new Date(wall - offset * 60_000), timeZone)
  if (again !== offset) offset = again
  const sign = offset < 0 ? '-' : '+'
  const abs = Math.abs(offset)
  return `${date}T${pad(h!)}:${pad(mi!)}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
}

/** Y-m-d plus days, as a calendar date (no zone involved). */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const t = new Date(Date.UTC(y!, m! - 1, d! + days))
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`
}

/** Today on the store's clock, Y-m-d. */
export function storeToday(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

/**
 * The two instants of a stretch from its first and last dates. A night needs a later last date (the checkout picks
 * them so); a single day whose check-out is not after its check-in runs to the next day's check-out.
 */
export function rentalStretch(first: string, last: string, terms: Pick<RentalTerms, 'check_in_time' | 'check_out_time'>, timeZone: string) {
  const sameDayBack = first === last && terms.check_out_time <= terms.check_in_time
  return {
    starts_at: zonedInstant(first, terms.check_in_time, timeZone),
    ends_at: zonedInstant(sameDayBack ? addDays(last, 1) : last, terms.check_out_time, timeZone),
  }
}

/**
 * A rental line's booking: its two instants and, where the shopper chose one, the unit. The contract still types
 * CartLine.booking as a service's (ends_at null only), though a rental line sends ends_at (business-types §74.2).
 */
export function rentalBooking(startsAt: string, endsAt: string, unit: string | null): NonNullable<CartLine['booking']> {
  const booking = { starts_at: startsAt, ends_at: endsAt, ...(unit ? { resource_id: unit } : {}) }
  return booking as unknown as NonNullable<CartLine['booking']>
}

/** The stretch a rental line carries, or null for any other line. */
export function rentalOf(line: Pick<CartLine, 'booking'> | null | undefined): { starts_at: string; ends_at: string } | null {
  const b = line?.booking as { starts_at?: unknown; ends_at?: unknown } | null | undefined
  return b && typeof b.starts_at === 'string' && typeof b.ends_at === 'string' ? { starts_at: b.starts_at, ends_at: b.ends_at } : null
}

const isDates = (v: unknown): v is RentalDates => isObject(v) && Array.isArray(v.dates)
const isQuote = (v: unknown): v is RentalQuote => isObject(v) && typeof v.available === 'boolean' && isObject(v.terms)

/** GET /storefront/rentals/{product}/dates: open · full · closed per day (a hint; the quote decides). 404: not rentable now. */
export function fetchRentalDates(
  ctx: RequestContext,
  productId: string,
  range: { from: string; to: string; variant?: string | null },
  signal?: AbortSignal,
): Promise<CallResult<RentalDates>> {
  const q = new URLSearchParams({ from: range.from, to: range.to })
  if (range.variant) q.set('variant', range.variant)
  return storefrontCall(ctx, 'GET', `/rentals/${encodeURIComponent(productId)}/dates?${q}`, { signal, accept: isDates })
}

/** GET /storefront/rentals/{product}/quote: the stretch's price and terms, or why not (too_short, too_long, too_soon, closed, full). */
export function fetchRentalQuote(
  ctx: RequestContext,
  productId: string,
  stretch: { starts_at: string; ends_at: string; variant?: string | null; unit?: string | null },
  signal?: AbortSignal,
): Promise<CallResult<RentalQuote>> {
  const q = new URLSearchParams({ starts_at: stretch.starts_at, ends_at: stretch.ends_at })
  if (stretch.variant) q.set('variant', stretch.variant)
  if (stretch.unit) q.set('unit', stretch.unit)
  return storefrontCall(ctx, 'GET', `/rentals/${encodeURIComponent(productId)}/quote?${q}`, { signal, accept: isQuote })
}

const isExtensionQuote = (v: unknown): v is RentalExtensionQuote =>
  isObject(v) && typeof v.ends_at === 'string' && isObject(v.quote) && typeof v.quote.total_amount === 'number'
const isPublicOrder = (v: unknown): v is PublicOrder => isObject(v) && typeof v.number === 'number'
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` })

/**
 * A signed-in shopper extends their own first rental (business-types §74, step 7): what it costs to move the return to endsAt,
 * then the extension with that quote's total_amount (a new order, 201). 409 rental_extension_not_allowed {reason} ·
 * rental_extension_pending · booking_change_not_allowed · booking_slot_taken · offers_changed {quote}; 429.
 */
export function fetchExtensionQuoteMine(ctx: RequestContext, token: string, number: number, endsAt: string): Promise<CallResult<RentalExtensionQuote>> {
  const q = new URLSearchParams({ ends_at: endsAt })
  return storefrontCall(ctx, 'GET', `/me/orders/${number}/rental/extensions/quote?${q}`, { headers: bearer(token), accept: isExtensionQuote })
}

export function extendRentalMine(
  ctx: RequestContext,
  token: string,
  number: number,
  input: { ends_at: string; expected_total_amount: number },
): Promise<CallResult<PublicOrder>> {
  return storefrontCall(ctx, 'POST', `/me/orders/${number}/rental/extensions`, { body: input, headers: bearer(token), accept: isPublicOrder })
}

/** The wall time (HH:MM) of an instant on the store's clock: a new return keeps the current one's time of day. */
export function wallTime(at: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).formatToParts(new Date(at))
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00'
  return `${get('hour')}:${get('minute')}`
}
