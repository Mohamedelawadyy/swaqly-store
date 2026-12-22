'use client'

import type { BookingDay } from '@/core/modules/booking'
import type { Locale } from '@/core/shared/i18n'
import type { CheckoutCopy } from './copy'

/* The appointment section of /book (spec 2026-12-22 services booking): a day, then an hour of that day. */

const TAGS: Record<Locale, string> = { ar: 'ar-EG', en: 'en-GB' }

/** The dates are already the store's: formatted in UTC so nothing shifts them again. */
const at = (date: string, hour = 12) => {
  const [y, m, d] = date.split('-').map(Number)
  return Date.UTC(y!, m! - 1, d!, hour)
}

type Props = {
  number: number
  days: BookingDay[]
  day: string | null
  hour: number | null
  error: string | null
  locale: Locale
  copy: CheckoutCopy
  onDay: (date: string) => void
  onHour: (hour: number) => void
}

export const HOURS_ID = 'plt-booking-hours'

export function BookingPicker({ number, days, day, hour, error, locale, copy, onDay, onHour }: Props) {
  const weekday = new Intl.DateTimeFormat(TAGS[locale], { weekday: 'short', timeZone: 'UTC' })
  const dayMonth = new Intl.DateTimeFormat(TAGS[locale], { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const time = new Intl.DateTimeFormat(TAGS[locale], { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })
  const open = days.find((d) => d.date === day) ?? null

  return (
    <section className="plt-checkout__section" aria-labelledby="plt-sec-booking">
      <h2 id="plt-sec-booking" className="plt-checkout__heading">
        <span className="plt-checkout__num" aria-hidden="true">
          {number}
        </span>
        {copy.appointment}
      </h2>
      <div className="plt-booking">
        <div role="group" aria-label={copy.pickDay} className="plt-booking__days">
          {days.map((d) => (
            <button
              key={d.date}
              type="button"
              className="plt-slot plt-slot--day"
              aria-pressed={d.date === day}
              onClick={() => onDay(d.date)}
            >
              <span className="plt-slot__top">{weekday.format(at(d.date))}</span>
              <span>{dayMonth.format(at(d.date))}</span>
            </button>
          ))}
        </div>
        {open ? (
          <div id={HOURS_ID} role="group" aria-label={copy.pickHour} className="plt-booking__hours">
            {open.hours.map((h) => (
              <button
                key={h}
                type="button"
                className="plt-slot"
                data-hour={h}
                aria-pressed={h === hour}
                onClick={() => onHour(h)}
              >
                {time.format(at(open.date, h))}
              </button>
            ))}
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="plt-field-error">
            {error}
          </p>
        ) : null}
      </div>
    </section>
  )
}
