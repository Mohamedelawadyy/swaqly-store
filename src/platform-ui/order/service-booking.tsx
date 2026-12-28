'use client'

import { useState } from 'react'
import type { BookingStatus, PublicOrder, PublicOrderBooking } from '@/core/contract/curated'
import { cancelBookingByLink } from '@/core/modules/booking'
import type { RequestContext } from '@/core/shared/http/request-context'
import type { Locale } from '@/core/shared/i18n'
import { BookingMove } from './booking-move'
import type { OrderCopy } from './copy'

/*
 * A service's booking on the tracking page (business-types §66.2): when, with whom and where, how many, where it stands,
 * and until when it can be cancelled. The cancel button shows only while the backend says can_cancel, asks first, and
 * answers with the order. A lookup (number and phone) gets no time or place: only the status is shown.
 */

const fill = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''))

type Props = {
  booking: PublicOrderBooking
  /** The service's product, to list the new times; null when it was removed (no move then). */
  productId: string | null
  token: string | null
  readOnly: boolean
  ctx: RequestContext
  locale: Locale
  copy: OrderCopy
  onOrder: (order: PublicOrder) => void
  onReload: () => void
}

const BADGE: Record<BookingStatus, string> = {
  held: 'pending',
  booked: 'confirmed',
  attended: 'delivered',
  expired: 'cancelled',
  cancelled_by_customer: 'cancelled',
  cancelled_by_store: 'cancelled',
  no_show: 'cancelled',
}

export function ServiceBooking({ booking, productId, token, readOnly, ctx, locale, copy, onOrder, onReload }: Props) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [moving, setMoving] = useState(false)
  const tag = locale === 'ar' ? 'ar-EG' : 'en-GB'
  const when = (iso: string) => {
    const at = new Date(iso)
    if (Number.isNaN(at.getTime())) return ''
    return new Intl.DateTimeFormat(tag, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: booking.time_zone || undefined,
    }).format(at)
  }
  const time = booking.starts_at
    ? when(booking.starts_at)
    : [booking.local_date, booking.local_time].filter(Boolean).join(' ')
  const person = booking.resource_public_name?.[locale] || booking.resource_public_name?.ar || booking.resource_public_name?.en || ''
  const place = [booking.address?.line, booking.address?.city].filter(Boolean).join(locale === 'ar' ? '، ' : ', ')
  const open = booking.state === 'held' || booking.state === 'booked'

  const cancel = async () => {
    if (!token) return
    setBusy(true)
    setNote('')
    const result = await cancelBookingByLink(ctx, token)
    setBusy(false)
    setAsking(false)
    if (result.ok) {
      onOrder(result.data)
      setNote(copy.bookingCancelled)
      return
    }
    if (result.code === 'booking_change_closed' || result.code === 'booking_change_not_allowed') {
      // The window ended, or the store stopped taking changes by link: read the order again for the real state.
      setNote(result.code === 'booking_change_closed' ? copy.bookingCancelClosed : copy.bookingCancelNotAllowed)
      onReload()
      return
    }
    setNote(copy.bookingCancelFailed)
  }

  return (
    <section className="plt-order__card" aria-labelledby="plt-booking-title">
      <h2 id="plt-booking-title" className="plt-order__h2">{booking.service_name_text || copy.bookingTitle}</h2>
      <p className={`plt-badge plt-badge--${BADGE[booking.state]}`}>{copy.bookingStatus[booking.state]}</p>
      <dl className="plt-order__facts">
        {time ? (
          <div>
            <dt>{copy.bookingWhen}</dt>
            <dd>{time}</dd>
          </div>
        ) : null}
        {person ? (
          <div>
            <dt>{copy.bookingWith}</dt>
            <dd>{person}</dd>
          </div>
        ) : null}
        {place ? (
          <div>
            <dt>{copy.bookingWhere}</dt>
            <dd>{place}</dd>
          </div>
        ) : null}
        {booking.party_size > 1 ? (
          <div>
            <dt>{copy.bookingParty}</dt>
            <dd>{fill(copy.bookingPartyOf, { n: booking.party_size })}</dd>
          </div>
        ) : null}
      </dl>
      {open && booking.cancel_until ? <p className="plt-note">{fill(copy.bookingCancelUntil, { date: when(booking.cancel_until) })}</p> : null}
      {moving && token && productId ? (
        <BookingMove
          productId={productId}
          token={token}
          timeZone={booking.time_zone || 'Africa/Cairo'}
          ctx={ctx}
          locale={locale}
          copy={copy}
          onMoved={(order) => {
            setMoving(false)
            onOrder(order)
            setNote(copy.bookingMoved)
          }}
          onRefused={(text) => {
            setMoving(false)
            setNote(text)
            onReload()
          }}
          onClose={() => setMoving(false)}
        />
      ) : booking.can_reschedule && open && token && productId && !readOnly && !asking ? (
        <button type="button" className="plt-button plt-button--quiet" onClick={() => setMoving(true)}>
          {copy.bookingMove}
        </button>
      ) : null}
      {booking.can_cancel && open && token && !readOnly && !moving ? (
        asking ? (
          <div className="plt-order__actions">
            <p>{copy.bookingCancelSure}</p>
            <button type="button" className="plt-button plt-button--quiet" disabled={busy} onClick={() => void cancel()}>
              {copy.bookingCancelYes}
            </button>
            <button type="button" className="plt-link" disabled={busy} onClick={() => setAsking(false)}>
              {copy.no}
            </button>
          </div>
        ) : (
          <button type="button" className="plt-button plt-button--quiet" onClick={() => setAsking(true)}>
            {copy.bookingCancel}
          </button>
        )
      ) : null}
      <p role="status" className="plt-note">
        {note}
      </p>
    </section>
  )
}
