import type { PublicOrderBooking, RentalShopperView } from '@/core/contract/curated'
import type { ReactNode } from 'react'
import type { Locale } from '@/core/shared/i18n'
import type { OrderCopy } from './copy'

/*
 * A rental on the tracking page (business-types §74.2, step 6): the planned pickup and return (or when they happened),
 * where the return stands, the unit's public name and the details the store made public, the ID check, and the security
 * deposit: what is due at pickup, then what was collected, given back or kept and why. The shopper is not messaged when
 * the deposit is settled: this is where they read it.
 */

const fill = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''))

type Props = {
  booking: PublicOrderBooking
  rental: RentalShopperView
  locale: Locale
  copy: OrderCopy
  money: (minor: number, currency: string) => string
  /** The extension, where the shopper may ask for one (signed in, a first rental still out or to be picked up). */
  extend?: ReactNode
}

export function RentalFacts({ booking, rental, locale, copy, money, extend }: Props) {
  const when = (iso: string) => {
    const at = new Date(iso)
    if (Number.isNaN(at.getTime())) return ''
    return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: booking.time_zone || undefined,
    }).format(at)
  }
  const unitName = rental.unit?.public_name?.[locale] || rental.unit?.public_name?.ar || rental.unit?.public_name?.en || ''
  const details = Object.entries(rental.unit?.details ?? {}).filter(
    ([, v]) => (typeof v === 'string' && v.trim() !== '') || typeof v === 'number',
  )
  const deposit = rental.security_deposit
  const m = (n: number) => (deposit ? money(n, deposit.currency) : '')
  const depositText = deposit
    ? {
        due: fill(copy.rentalDepositDue, { amount: m(deposit.due_amount) }),
        collected: fill(copy.rentalDepositCollected, { amount: m(deposit.collected_amount) }),
        waived: copy.rentalDepositWaived,
        not_collected: copy.rentalDepositNotCollected,
        refunded: fill(copy.rentalDepositRefunded, { amount: m(deposit.refunded_amount) }),
        partly_kept: fill(copy.rentalDepositPartlyKept, { refunded: m(deposit.refunded_amount), kept: m(deposit.kept_amount) }),
        kept: fill(copy.rentalDepositKept, { kept: m(deposit.kept_amount) }),
      }[deposit.state]
    : ''
  const returnText = rental.return_state === 'not_applicable' || rental.return_state === 'not_due' ? '' : copy.rentalReturnState[rental.return_state]

  return (
    <section className="plt-order__card" aria-labelledby="plt-order-rental">
      <h2 id="plt-order-rental" className="plt-order__h2">
        {booking.service_name_text || copy.rentalTitle}
      </h2>
      {returnText ? (
        <p className={`plt-badge plt-badge--rental-${rental.return_state}`} data-testid="plt-rental-return">
          {returnText}
        </p>
      ) : null}
      <dl className="plt-order__facts">
        <div>
          <dt>{rental.picked_up_at ? copy.rentalPickedUp : copy.rentalPickup}</dt>
          <dd>{when(rental.picked_up_at ?? rental.planned_pickup_at)}</dd>
        </div>
        <div>
          <dt>{rental.handed_back_at ? copy.rentalHandedBack : copy.rentalReturn}</dt>
          <dd>{when(rental.handed_back_at ?? rental.planned_return_at)}</dd>
        </div>
        <div>
          <dt>{copy.rentalLength}</dt>
          <dd>{fill(rental.pricing_unit === 'night' ? copy.rentalNights : copy.rentalDays, { n: rental.units_count })}</dd>
        </div>
        {unitName ? (
          <div>
            <dt>{copy.rentalUnit}</dt>
            <dd>{unitName}</dd>
          </div>
        ) : null}
        {details.map(([key, value]) => (
          <div key={key}>
            <dt>{copy.rentalDetail[key] ?? key}</dt>
            <dd>{String(value)}</dd>
          </div>
        ))}
        {deposit ? (
          <div data-testid="plt-rental-deposit">
            <dt>{copy.rentalDeposit}</dt>
            <dd>
              {depositText}
              {deposit.kept_amount > 0 && deposit.kept_reason !== 'none' ? (
                <span className="plt-note"> {copy.rentalKeptReason[deposit.kept_reason]}</span>
              ) : null}
              {deposit.kept_note ? <span className="plt-note"> {deposit.kept_note}</span> : null}
            </dd>
          </div>
        ) : null}
      </dl>
      {rental.id_check === 'shown_at_pickup' && !rental.picked_up_at ? <p className="plt-note">{copy.rentalIdCheck}</p> : null}
      {extend}
    </section>
  )
}
