'use client'

import { useEffect, useRef, useState } from 'react'
import type { BookingAvailability, BookingDates, PublicOrder } from '@/core/contract/curated'
import { addDays, fetchServiceDates, fetchServiceStarts, rescheduleBookingByLink, storeToday } from '@/core/modules/booking'
import type { RequestContext } from '@/core/shared/http/request-context'
import type { Locale } from '@/core/shared/i18n'
import { BookingPicker, HOURS_ID } from '../checkout/booking-picker'
import { checkoutCopy } from '../checkout/copy'
import type { OrderCopy } from './copy'

/*
 * Moving a booking from its tracking link (business-types §66.2 step 8): the same service and party, a new start picked
 * with the same two calls as booking (the days, then a day's starts). The answer is the order with its booking.
 */

type Props = {
  productId: string
  token: string
  timeZone: string
  ctx: RequestContext
  locale: Locale
  copy: OrderCopy
  /** Moved: the order as it is now. */
  onMoved: (order: PublicOrder) => void
  /** Refused for good (limit, window closed, not by link): the reason, and the order read again. */
  onRefused: (text: string) => void
  onClose: () => void
}

export function BookingMove({ productId, token, timeZone, ctx, locale, copy, onMoved, onRefused, onClose }: Props) {
  const words = checkoutCopy(locale, { booking: true })
  const [days, setDays] = useState<BookingDates['dates'] | null>(null)
  const [day, setDay] = useState<string | null>(null)
  const [starts, setStarts] = useState<BookingAvailability | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [start, setStart] = useState<string | null>(null)
  const [resource, setResource] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const dayRef = useRef<string | null>(null)

  const loadStarts = async (date: string) => {
    dayRef.current = date
    setStarts(null)
    setState('loading')
    const result = await fetchServiceStarts(ctx, productId, date)
    if (dayRef.current !== date) return
    if (result.ok) setStarts(result.data)
    setState(result.ok ? 'ready' : 'failed')
  }
  /** The panel opens loading; a retry says so itself. */
  const loadDays = () => {
    const today = storeToday(new Date(), timeZone)
    return fetchServiceDates(ctx, productId, { from: today, to: addDays(today, 13) }).then((result) => {
      if (!result.ok) return setState('failed')
      setDays(result.data.dates)
      const first = result.data.dates.find((d) => d.state === 'open')
      if (!first) return setState('ready')
      setDay(first.date)
      void loadStarts(first.date)
    })
  }

  useEffect(() => {
    void loadDays()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read once when the panel opens; later days load on a pick
  }, [])

  const pickDay = (date: string) => {
    setDay(date)
    setStart(null)
    setResource(null)
    void loadStarts(date)
  }

  const save = async () => {
    if (!start) {
      setError(words.chooseSlot)
      document.querySelector<HTMLButtonElement>(`#${HOURS_ID} button:not(:disabled)`)?.focus()
      return
    }
    setBusy(true)
    setError(null)
    const result = await rescheduleBookingByLink(ctx, token, { starts_at: start, ...(resource ? { resource_id: resource } : {}) })
    setBusy(false)
    if (result.ok) return onMoved(result.data)
    if (result.code === 'booking_slot_taken') {
      // Taken meanwhile: the day's starts again, and another is asked for.
      setError(words.startTaken)
      if (day) pickDay(day)
      return
    }
    if (result.code === 'booking_reschedule_limit') return onRefused(copy.bookingMoveLimit)
    if (result.code === 'booking_change_closed') return onRefused(copy.bookingCancelClosed)
    if (result.code === 'booking_change_not_allowed') return onRefused(copy.bookingMoveNotAllowed)
    setError(result.status === 429 ? copy.bookingTooMany : copy.bookingMoveFailed)
  }

  return (
    <div className="plt-booking-move">
      <h3 className="plt-booking-move__title">{copy.bookingMoveTitle}</h3>
      <BookingPicker
        number={null}
        dates={days}
        day={day}
        starts={starts?.starts ?? null}
        state={state}
        chosen={start}
        resource={resource}
        timeZone={starts?.time_zone || timeZone}
        error={error}
        locale={locale}
        copy={words}
        onDay={pickDay}
        onStart={(at) => {
          setStart(at)
          setResource(null)
          setError(null)
        }}
        onResource={setResource}
        onRetry={() => {
          if (day) return void loadStarts(day)
          setState('loading')
          void loadDays()
        }}
        terms={null}
        money={() => ''}
      />
      <div className="plt-order__actions">
        <button type="button" className="plt-button" disabled={busy} onClick={() => void save()}>
          {copy.bookingMoveSave}
        </button>
        <button type="button" className="plt-link" disabled={busy} onClick={onClose}>
          {copy.bookingMoveKeep}
        </button>
      </div>
    </div>
  )
}
