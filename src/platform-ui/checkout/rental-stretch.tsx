'use client'

import type { RentalQuoteTerms } from '@/core/contract/curated'
import type { Locale } from '@/core/shared/i18n'
import type { CheckoutCopy } from './copy'

/*
 * A rental's stretch at the top of /book (business-types §74.2): the pickup and the return on the store's clock, the
 * days or nights the quote counted, and what happens at pickup (the security deposit, outside the order; the ID, only
 * looked at). The dates are changed on the product page.
 */

const fill = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''))

type Props = {
  number: number
  startsAt: string
  endsAt: string
  timeZone: string | null
  /** The quote's rental terms once priced; null before. */
  terms: RentalQuoteTerms | null
  changeHref: string
  locale: Locale
  copy: CheckoutCopy
  money: (minor: number) => string
}

export function RentalStretch({ number, startsAt, endsAt, timeZone, terms, changeHref, locale, copy, money }: Props) {
  const when = (iso: string) => {
    const at = new Date(iso)
    if (Number.isNaN(at.getTime())) return iso
    return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: timeZone ?? undefined,
    }).format(at)
  }
  return (
    <section className="plt-checkout__section" aria-labelledby="plt-sec-rental">
      <h2 id="plt-sec-rental" className="plt-checkout__heading">
        <span className="plt-checkout__num" aria-hidden="true">
          {number}
        </span>
        {copy.rentalTitle}
      </h2>
      <dl className="plt-rental">
        <div>
          <dt>{copy.rentalFrom}</dt>
          <dd data-testid="plt-rental-from">{when(startsAt)}</dd>
        </div>
        <div>
          <dt>{copy.rentalTo}</dt>
          <dd data-testid="plt-rental-to">{when(endsAt)}</dd>
        </div>
      </dl>
      {terms ? (
        <ul className="plt-rental__terms">
          <li>{fill(terms.pricing_unit === 'night' ? copy.rentalNights : copy.rentalDays, { n: terms.units_count })}</li>
          {terms.security_deposit_amount > 0 ? <li>{fill(copy.rentalDeposit, { amount: money(terms.security_deposit_amount) })}</li> : null}
          {terms.id_check === 'shown_at_pickup' ? <li>{copy.rentalId}</li> : null}
        </ul>
      ) : null}
      <a className="plt-link" href={changeHref}>
        {copy.rentalChange}
      </a>
    </section>
  )
}
