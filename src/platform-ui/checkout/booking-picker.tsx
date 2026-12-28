'use client'

import type { BookingAvailability, BookingDates, QuoteBookingTerms } from '@/core/contract/curated'
import { startTime } from '@/core/modules/booking'
import type { Locale } from '@/core/shared/i18n'
import type { CheckoutCopy } from './copy'

/*
 * The appointment section of /book (backend reply 2026-12-25 §6, business-types §66.2): the store's days (full and
 * closed greyed), then the chosen day's starts. Only an available start can be taken; full, too soon and closed ones
 * show why. Where the service lets the shopper choose, the people or places free at that start follow ("anyone" first).
 */

const TAGS: Record<Locale, string> = { ar: 'ar-EG', en: 'en-GB' }

/** The dates are already the store's: formatted in UTC so nothing shifts them again. */
const at = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return Date.UTC(y!, m! - 1, d!, 12)
}

type Start = BookingAvailability['starts'][number]

type Props = {
  /** null: inside another card (moving a booking on the tracking page), with no heading of its own. */
  number: number | null
  /** null while the days load. */
  dates: BookingDates['dates'] | null
  day: string | null
  /** The chosen day's starts; null while they load or when they failed. */
  starts: Start[] | null
  state: 'loading' | 'ready' | 'failed'
  chosen: string | null
  resource: string | null
  timeZone: string
  error: string | null
  locale: Locale
  copy: CheckoutCopy
  onDay: (date: string) => void
  onStart: (startsAt: string) => void
  onResource: (id: string | null) => void
  onRetry: () => void
  /** The quote's terms once a time is chosen (state booked); null before. */
  terms: QuoteBookingTerms | null
  money: (minor: number) => string
}

export const HOURS_ID = 'plt-booking-hours'

export function BookingPicker({
  number,
  dates,
  day,
  starts,
  state,
  chosen,
  resource,
  timeZone,
  error,
  locale,
  copy,
  onDay,
  onStart,
  onResource,
  onRetry,
  terms,
  money,
}: Props) {
  const weekday = new Intl.DateTimeFormat(TAGS[locale], { weekday: 'short', timeZone: 'UTC' })
  const dayMonth = new Intl.DateTimeFormat(TAGS[locale], { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const open = starts?.filter((s) => s.state === 'available').length ?? 0
  const picked = starts?.find((s) => s.starts_at === chosen) ?? null
  const people = picked?.resources?.filter((r) => r.public_name) ?? []
  const noneOpen = !!dates && dates.length > 0 && !dates.some((d) => d.state === 'open')
  const when = new Intl.DateTimeFormat(TAGS[locale], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  })
  const fill = (text: string, values: Record<string, string>) =>
    text.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? '')
  const rules: string[] = []
  if (terms?.state === 'booked') {
    if (terms.free_cancel_state === 'open' && terms.free_cancel_until)
      rules.push(fill(copy.freeCancelUntil, { date: when.format(new Date(terms.free_cancel_until)) }))
    if (terms.free_cancel_state === 'passed') rules.push(copy.freeCancelPassed)
    if (terms.deposit.state === 'asked' && terms.deposit.amount > 0)
      rules.push(fill(copy.depositAsked, { amount: money(terms.deposit.amount) }))
    if (terms.deposit.state === 'depends_on_shopper')
      rules.push(
        fill(copy.depositDepends, {
          amount: money(Math.max(terms.deposit.amount, terms.deposit.amount_if_new_or_risky)),
        }),
      )
    if (terms.max_keep.percent > 0) rules.push(fill(copy.maxKeep, { percent: String(terms.max_keep.percent) }))
  }

  const picker = (
    <div className="plt-booking">
      {dates ? (
        <div role="group" aria-label={copy.pickDay} className="plt-booking__days">
          {dates.map((d) => {
            const off = d.state !== 'open'
            return (
              <button
                key={d.date}
                type="button"
                className="plt-slot plt-slot--day"
                aria-pressed={d.date === day}
                disabled={off}
                data-date={d.date}
                onClick={() => onDay(d.date)}
              >
                <span className="plt-slot__top">{weekday.format(at(d.date))}</span>
                <span>{dayMonth.format(at(d.date))}</span>
                {off ? <span className="plt-slot__why">{copy.slotStates[d.state as 'full' | 'closed']}</span> : null}
              </button>
            )
          })}
        </div>
      ) : null}
      {noneOpen ? <p className="plt-note">{copy.slotsNone}</p> : null}
      {state === 'loading' && !noneOpen ? (
        <p className="plt-note" role="status">
          {copy.slotsLoading}
        </p>
      ) : null}
      {state === 'failed' ? (
        <div className="plt-alert">
          <p>{copy.slotsFailed}</p>
          <button type="button" className="plt-button plt-button--quiet" onClick={onRetry}>
            {copy.retry}
          </button>
        </div>
      ) : null}
      {state === 'ready' && starts && starts.length > 0 ? (
        <div id={HOURS_ID} role="group" aria-label={copy.pickHour} className="plt-booking__hours">
          {starts.map((s) => {
            const taken = s.state !== 'available'
            return (
              <button
                key={s.starts_at}
                type="button"
                className="plt-slot"
                data-starts={s.starts_at}
                aria-pressed={s.starts_at === chosen}
                disabled={taken}
                onClick={() => onStart(s.starts_at)}
              >
                <bdi>{startTime(s.starts_at, timeZone, locale)}</bdi>
                {taken ? (
                  <span className="plt-slot__why">{copy.slotStates[s.state as 'full' | 'too_soon' | 'closed']}</span>
                ) : null}
              </button>
            )
          })}
        </div>
      ) : null}
      {state === 'ready' && starts && open === 0 ? <p className="plt-note">{copy.slotsNone}</p> : null}
      {people.length > 0 ? (
        <fieldset className="plt-booking__people">
          <legend className="plt-field__label">{copy.pickResource}</legend>
          <label className="plt-check">
            <input type="radio" name="booking_resource" checked={resource === null} onChange={() => onResource(null)} />
            <span>{copy.anyResource}</span>
          </label>
          {people.map((r) => (
            <label key={r.id} className="plt-check">
              <input
                type="radio"
                name="booking_resource"
                checked={resource === r.id}
                onChange={() => onResource(r.id)}
              />
              <span>{r.public_name?.[locale] || r.public_name?.ar || r.public_name?.en}</span>
            </label>
          ))}
        </fieldset>
      ) : null}
      {chosen && rules.length > 0 ? (
        <ul className="plt-booking__terms">
          {rules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      ) : null}
      {error ? (
        <p role="alert" className="plt-field-error">
          {error}
        </p>
      ) : null}
    </div>
  )
  if (number === null) return picker
  return (
    <section className="plt-checkout__section" aria-labelledby="plt-sec-booking">
      <h2 id="plt-sec-booking" className="plt-checkout__heading">
        <span className="plt-checkout__num" aria-hidden="true">
          {number}
        </span>
        {copy.appointment}
      </h2>
      {picker}
    </section>
  )
}
