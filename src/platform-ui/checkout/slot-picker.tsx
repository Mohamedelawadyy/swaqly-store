'use client'

import type { DeliverySlot } from '@/core/contract/curated'
import type { Locale } from '@/core/shared/i18n'
import type { CheckoutCopy } from './copy'

/*
 * A menu store's delivery time (backend reply 2026-12-25 §5.3): one of the store's dates, then a slot of that date.
 * Only an available slot can be chosen; full, too soon and closed ones show why. Times are the store's (from, to).
 */

const TAGS: Record<Locale, string> = { ar: 'ar-EG', en: 'en-GB' }

/** The dates are already the store's: formatted in UTC so nothing shifts them again. */
const at = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return Date.UTC(y!, m! - 1, d!, 12)
}

export const SLOTS_ID = 'plt-delivery-slots'

type Props = {
  number: number
  dates: string[]
  date: string | null
  /** The chosen date's slots; null while they load or when they failed. */
  slots: DeliverySlot[] | null
  state: 'loading' | 'ready' | 'failed'
  chosen: string | null
  error: string | null
  locale: Locale
  copy: CheckoutCopy
  onDate: (date: string) => void
  onSlot: (startsAt: string) => void
  onRetry: () => void
}

export function SlotPicker({ number, dates, date, slots, state, chosen, error, locale, copy, onDate, onSlot, onRetry }: Props) {
  const weekday = new Intl.DateTimeFormat(TAGS[locale], { weekday: 'short', timeZone: 'UTC' })
  const dayMonth = new Intl.DateTimeFormat(TAGS[locale], { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const open = slots?.filter((s) => s.state === 'available').length ?? 0

  return (
    <section className="plt-checkout__section" aria-labelledby="plt-sec-slot">
      <h2 id="plt-sec-slot" className="plt-checkout__heading">
        <span className="plt-checkout__num" aria-hidden="true">
          {number}
        </span>
        {copy.deliveryTime}
      </h2>
      <div className="plt-booking">
        <div role="group" aria-label={copy.pickDate} className="plt-booking__days">
          {dates.map((d) => (
            <button key={d} type="button" className="plt-slot plt-slot--day" aria-pressed={d === date} onClick={() => onDate(d)}>
              <span className="plt-slot__top">{weekday.format(at(d))}</span>
              <span>{dayMonth.format(at(d))}</span>
            </button>
          ))}
        </div>
        {state === 'loading' ? (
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
        {state === 'ready' && slots && slots.length > 0 ? (
          <div id={SLOTS_ID} role="group" aria-label={copy.pickSlot} className="plt-booking__hours">
            {slots.map((slot) => {
              const taken = slot.state !== 'available'
              return (
                <button
                  key={slot.starts_at}
                  type="button"
                  className="plt-slot"
                  aria-pressed={slot.starts_at === chosen}
                  disabled={taken}
                  data-starts={slot.starts_at}
                  onClick={() => onSlot(slot.starts_at)}
                >
                  <bdi dir="ltr">
                    {slot.from}–{slot.to}
                  </bdi>
                  {taken ? <span className="plt-slot__why">{copy.slotStates[slot.state as Exclude<DeliverySlot['state'], 'available'>]}</span> : null}
                </button>
              )
            })}
          </div>
        ) : null}
        {state === 'ready' && slots && open === 0 ? <p className="plt-note">{copy.slotsNone}</p> : null}
        {error ? (
          <p role="alert" className="plt-field-error">
            {error}
          </p>
        ) : null}
      </div>
    </section>
  )
}
