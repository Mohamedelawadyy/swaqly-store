'use client'

import { useEffect, useState } from 'react'
import type { PublicOrder, RentalExtensionQuote, RentalShopperView } from '@/core/contract/curated'
import { clearSession, readSession } from '@/core/modules/account'
import { addDays, extendRentalMine, fetchExtensionQuoteMine, storeToday, wallTime, zonedInstant } from '@/core/modules/booking'
import type { RequestContext } from '@/core/shared/http/request-context'
import { localizedHref, type Locale } from '@/core/shared/i18n'
import { storageScope } from '@/core/shared/storage'
import type { OrderCopy } from './copy'

/*
 * Extending a rental (business-types §74, step 7), for a signed-in shopper only: a later return date (the new return keeps
 * the current one's time of day), its price from the extension quote, then the extension with that quote's total. It is a
 * new order, paid like the first; the first order stays as it was.
 */

const fill = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''))

type Props = {
  orderNumber: number
  rental: RentalShopperView
  timeZone: string
  ctx: RequestContext
  locale: Locale
  copy: OrderCopy
  money: (minor: number, currency: string) => string
  /** The return moved meanwhile: read the order again. */
  onReload: () => void
}

type Outcome = { kind: 'placed'; order: PublicOrder } | { kind: 'gone'; text: string }

export function RentalExtend({ orderNumber, rental, timeZone, ctx, locale, copy, money, onReload }: Props) {
  const [token, setToken] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState('')
  const [quote, setQuote] = useState<RentalExtensionQuote | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [outcome, setOutcome] = useState<Outcome | null>(null)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the session is only readable after hydration
    setToken(readSession(window, storageScope(window))?.token ?? null)
  }, [])

  const returnDay = storeToday(new Date(rental.planned_return_at), timeZone)
  const when = (iso: string) =>
    new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      hour: 'numeric',
      minute: '2-digit',
      timeZone,
    }).format(new Date(iso))

  /** A refusal the shopper can do nothing about here: the panel goes, the reason stays. */
  const refused = (code: string, errors: unknown): string | null => {
    const reason = typeof errors === 'object' && errors !== null ? (errors as { reason?: unknown }).reason : undefined
    if (code === 'rental_extension_not_allowed' && reason === 'ends_before_return') return null
    if (code === 'rental_extension_not_allowed' && reason === 'return_moved') {
      onReload()
      return copy.rentalExtendReturnMoved
    }
    if (code === 'rental_extension_not_allowed') return copy.rentalExtendClosed
    if (code === 'rental_extension_pending') return copy.rentalExtendPending
    if (code === 'booking_change_not_allowed') return copy.rentalExtendNotAllowed
    return null
  }
  const failure = (result: { status: number; code: string; errors: unknown }) => {
    if (result.status === 401 && token) {
      clearSession(window, storageScope(window))
      setToken(null)
      return setOutcome({ kind: 'gone', text: copy.rentalExtendSignIn })
    }
    const gone = refused(result.code, result.errors)
    if (gone) return setOutcome({ kind: 'gone', text: gone })
    setError(
      result.code === 'rental_extension_not_allowed'
        ? copy.rentalExtendLater
        : result.code === 'booking_slot_taken' || result.code === 'rental_stretch_invalid'
          ? copy.rentalExtendTaken
          : result.status === 429
            ? copy.bookingTooMany
            : copy.rentalExtendFailed,
    )
  }

  const pick = async (next: string) => {
    setDate(next)
    setQuote(null)
    setError('')
    if (!token || !next) return
    const endsAt = zonedInstant(next, wallTime(rental.planned_return_at, timeZone), timeZone)
    setBusy(true)
    const result = await fetchExtensionQuoteMine(ctx, token, orderNumber, endsAt)
    setBusy(false)
    if (result.ok) setQuote(result.data)
    else failure(result)
  }

  const confirm = async () => {
    if (!token || !quote) return
    setBusy(true)
    setError('')
    const result = await extendRentalMine(ctx, token, orderNumber, { ends_at: quote.ends_at, expected_total_amount: quote.quote.total_amount })
    setBusy(false)
    if (result.ok) return setOutcome({ kind: 'placed', order: result.data })
    if (result.code === 'offers_changed') {
      // The price moved: the new one is shown and asked again.
      const fresh = (result.errors as { quote?: RentalExtensionQuote['quote'] } | null)?.quote
      if (fresh && typeof fresh.total_amount === 'number') setQuote({ ...quote, quote: fresh })
      return setError(copy.rentalExtendPriceChanged)
    }
    failure(result)
  }

  if (outcome?.kind === 'placed') {
    const next = outcome.order
    const label = fill(copy.rentalExtendPlaced, { number: next.number, amount: money(next.due_amount, next.currency) })
    return (
      <p role="status" className="plt-note">
        {next.tracking_token ? <a href={localizedHref(locale, `/orders/track/${encodeURIComponent(next.tracking_token)}`)}>{label}</a> : label}
      </p>
    )
  }
  if (outcome?.kind === 'gone')
    return (
      <p role="status" className="plt-note">
        {outcome.text}
      </p>
    )
  if (!token) return null
  if (!open)
    return (
      <button type="button" className="plt-button plt-button--quiet" onClick={() => setOpen(true)}>
        {copy.rentalExtend}
      </button>
    )

  return (
    <div className="plt-booking-move">
      <h3 className="plt-booking-move__title">{copy.rentalExtendTitle}</h3>
      <label className="plt-field">
        <span className="plt-field__label">{copy.rentalExtendUntil}</span>
        <input
          type="date"
          className="plt-input"
          min={addDays(returnDay, 1)}
          value={date}
          disabled={busy}
          onChange={(e) => void pick(e.target.value)}
        />
      </label>
      {quote ? (
        <p className="plt-note" data-testid="plt-extension-price">
          {fill(copy.rentalExtendPrice, { date: when(quote.ends_at), amount: money(quote.quote.total_amount, quote.quote.currency) })}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="plt-field-error">
          {error}
        </p>
      ) : null}
      <div className="plt-order__actions">
        <button type="button" className="plt-button" disabled={busy || !quote} onClick={() => void confirm()}>
          {copy.rentalExtendConfirm}
        </button>
        <button type="button" className="plt-link" disabled={busy} onClick={() => setOpen(false)}>
          {copy.bookingMoveKeep}
        </button>
      </div>
    </div>
  )
}
