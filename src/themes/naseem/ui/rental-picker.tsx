'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { RentalDates, RentalQuote, RentalTerms } from '@/core/contract/curated'
import { addDays, fetchRentalDates, fetchRentalQuote, rentalStretch, storeToday } from '@/core/modules/booking'
import { formatMoney } from '@/core/shared/money'
import type { Locale } from '@/core/shared/i18n'
import { findVariant } from '../rules/purchase'
import { cn } from './cn'
import { go } from './navigate'

/*
 * A rental's stretch on the product page (business-types §74.2): a month of days from GET …/dates (full and closed
 * greyed: a hint), the first and last day picked, then GET …/quote decides: the price, each day or night, the terms
 * (check-in and check-out, the security deposit taken at pickup outside the order, the ID shown at pickup) or why not.
 * «Book» goes to the booking checkout with the stretch's two instants. Quantity is always one unit.
 */

export type RentalLabels = {
  title: string
  pickStart: string
  pickEnd: string
  prevMonth: string
  nextMonth: string
  /** {n} */
  nights: string
  days: string
  from: string
  to: string
  checkIn: string
  checkOut: string
  /** {amount} */
  deposit: string
  idCheck: string
  /** {minutes} */
  grace: string
  chooseUnit: string
  book: string
  loading: string
  failed: string
  retry: string
  /** {name} */
  pickOption: string
  unavailableChoice: string
  reasons: Record<NonNullable<RentalQuote['reason']>, string>
  /** {min} {max} */
  limits: string
  full: string
  closed: string
  breakdown: string
}

type Props = {
  browser: { apiUrl: string; store: string; deviceId: string | null }
  locale: Locale
  formId: string
  productId: string
  slug: string
  variants: { id: string; options: Record<string, string>; in_stock: boolean }[]
  optionKeys: string[]
  optionNames: Record<string, string>
  terms: RentalTerms
  currency: string
  timeZone: string
  bookHref: string
  labels: RentalLabels
}

const fill = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''))
const TAGS: Record<Locale, string> = { ar: 'ar-EG', en: 'en-GB' }
/** A date drawn at noon UTC: the dates are the store's already, nothing may shift them. */
const noon = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return Date.UTC(y!, m! - 1, d!, 12)
}
const monthStart = (date: string) => `${date.slice(0, 7)}-01`
const nextMonth = (first: string) => {
  const [y, m] = first.split('-').map(Number)
  return m === 12 ? `${y! + 1}-01-01` : `${y}-${String(m! + 1).padStart(2, '0')}-01`
}
const monthEnd = (first: string) => addDays(nextMonth(first), -1)

type Quoted = { state: 'idle' } | { state: 'loading' } | { state: 'failed' } | { state: 'ready'; quote: RentalQuote }

export function RentalPicker({ browser, locale, formId, productId, slug, variants, optionKeys, optionNames, terms, currency, timeZone, bookHref, labels }: Props) {
  const ctx = useMemo(() => ({ apiUrl: browser.apiUrl, store: browser.store, locale, deviceId: browser.deviceId ?? undefined }), [browser, locale])
  const [today, setToday] = useState<string | null>(null)
  const [month, setMonth] = useState<string | null>(null)
  const [days, setDays] = useState<Record<string, RentalDates['dates'][number]['state']>>({})
  const [first, setFirst] = useState<string | null>(null)
  const [last, setLast] = useState<string | null>(null)
  const [quoted, setQuoted] = useState<Quoted>({ state: 'idle' })
  const [unit, setUnit] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const asked = useRef(0)
  const night = terms.pricing_unit === 'night'

  // Today is the store's, known only in the browser (the page is cached).
  useEffect(() => {
    const now = storeToday(new Date(), timeZone)
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- the clock is only read after hydration */
    setToday(now)
    setMonth(monthStart(now))
  }, [timeZone])

  // The month's days: a hint only, so a failure leaves them all pickable and the quote decides.
  useEffect(() => {
    if (!month || !today) return
    const controller = new AbortController()
    const from = month < today ? today : month
    void fetchRentalDates(ctx, productId, { from, to: monthEnd(month) }, controller.signal).then((r) => {
      if (!r.ok) return
      setDays((before) => ({ ...before, ...Object.fromEntries(r.data.dates.map((d) => [d.date, d.state])) }))
    })
    return () => controller.abort()
  }, [ctx, productId, month, today])

  const chosenVariant = (): { ok: true; id: string | null } | { ok: false } => {
    if (variants.length === 0) return { ok: true, id: null }
    const form = document.getElementById(formId)
    const data = form instanceof HTMLFormElement ? new FormData(form) : null
    const chosen: Record<string, string> = {}
    for (const key of optionKeys) {
      const value = data?.get(key)
      if (typeof value === 'string' && value) chosen[key] = value
    }
    const found = findVariant(variants, chosen)
    if (found) return { ok: true, id: found.id }
    const missing = optionKeys.find((k) => !(k in chosen))
    setNote(missing === undefined ? labels.unavailableChoice : fill(labels.pickOption, { name: optionNames[missing] ?? missing }))
    return { ok: false }
  }

  const quote = async (start: string, end: string, chosenUnit: string | null) => {
    const variant = chosenVariant()
    if (!variant.ok) {
      setQuoted({ state: 'idle' })
      return
    }
    setNote('')
    const id = ++asked.current
    setQuoted({ state: 'loading' })
    const stretch = rentalStretch(start, end, terms, timeZone)
    const r = await fetchRentalQuote(ctx, productId, { ...stretch, variant: variant.id, unit: chosenUnit })
    if (id !== asked.current) return
    setQuoted(r.ok ? { state: 'ready', quote: r.data } : { state: 'failed' })
  }

  const pick = (date: string) => {
    setNote('')
    // A new stretch: no first day yet, both already set, or a day before (for nights: not after) the first.
    if (!first || last || date < first || (night && date === first)) {
      setFirst(date)
      setLast(null)
      setUnit(null)
      setQuoted({ state: 'idle' })
      return
    }
    setLast(date)
    void quote(first, date, unit)
  }

  const book = () => {
    if (quoted.state !== 'ready' || !quoted.quote.available || !first || !last) return
    const variant = chosenVariant()
    if (!variant.ok) return
    const stretch = rentalStretch(first, last, terms, timeZone)
    const q = new URLSearchParams({ product: productId, starts: stretch.starts_at, ends: stretch.ends_at, from: slug })
    if (variant.id) q.set('variant', variant.id)
    if (unit) q.set('unit', unit)
    go(`${bookHref}?${q}`)
  }

  const money = (minor: number) => formatMoney(minor, currency, locale)
  const dayName = new Intl.DateTimeFormat(TAGS[locale], { day: 'numeric', month: 'long', weekday: 'short', timeZone: 'UTC' })
  const monthName = new Intl.DateTimeFormat(TAGS[locale], { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const weekday = new Intl.DateTimeFormat(TAGS[locale], { weekday: 'narrow', timeZone: 'UTC' })
  const at = (date: string, time: string) => `${dayName.format(noon(date))}${locale === 'ar' ? '، ' : ', '}${time}`

  // The month's grid: Sunday first, blanks before the 1st.
  const cells: (string | null)[] = []
  if (month) {
    const lead = new Date(noon(month)).getUTCDay()
    for (let i = 0; i < lead; i++) cells.push(null)
    for (let d = month; d <= monthEnd(month); d = addDays(d, 1)) cells.push(d)
  }
  const heads = Array.from({ length: 7 }, (_, i) => weekday.format(Date.UTC(2026, 0, 4 + i, 12)))
  const current = quoted.state === 'ready' ? quoted.quote : null
  const units = current?.available ? current.units : null

  return (
    <section id="nsm-rental" aria-labelledby="nsm-rental-title" className="nsm:flex nsm:flex-col nsm:gap-4">
      <h2 id="nsm-rental-title" className="nsm:font-bold">
        {labels.title}
      </h2>
      <p className="nsm:text-sm nsm:text-muted" aria-live="polite">
        {!first || last ? labels.pickStart : labels.pickEnd}
      </p>

      {month && today ? (
        <div className="nsm:rounded-theme nsm:border nsm:border-line/60 nsm:bg-bg nsm:p-3">
          <div className="nsm:mb-2 nsm:flex nsm:items-center nsm:justify-between">
            <button
              type="button"
              className="nsm:size-10 nsm:rounded-full nsm:text-lg nsm:hover:bg-soft nsm:disabled:opacity-30"
              aria-label={labels.prevMonth}
              disabled={month <= monthStart(today)}
              onClick={() => setMonth(monthStart(addDays(month, -1)))}
            >
              <span aria-hidden="true" className="nsm:inline-block nsm:rtl:rotate-180">
                ‹
              </span>
            </button>
            <p className="nsm:font-bold" aria-live="polite">
              {monthName.format(noon(month))}
            </p>
            <button type="button" className="nsm:size-10 nsm:rounded-full nsm:text-lg nsm:hover:bg-soft" aria-label={labels.nextMonth} onClick={() => setMonth(nextMonth(month))}>
              <span aria-hidden="true" className="nsm:inline-block nsm:rtl:rotate-180">
                ›
              </span>
            </button>
          </div>
          <div className="nsm:grid nsm:grid-cols-7 nsm:gap-1 nsm:text-center nsm:text-sm" role="group" aria-label={monthName.format(noon(month))}>
            {heads.map((h, i) => (
              <span key={`h${i}`} aria-hidden="true" className="nsm:py-1 nsm:text-xs nsm:text-muted">
                {h}
              </span>
            ))}
            {cells.map((date, i) => {
              if (!date) return <span key={`b${i}`} />
              const state = days[date]
              const off = date < today || state === 'full' || state === 'closed'
              const edge = date === first || date === last
              const inside = !!first && !!last && date > first && date < last
              const why = state === 'full' ? labels.full : state === 'closed' ? labels.closed : ''
              return (
                <button
                  key={date}
                  type="button"
                  data-date={date}
                  disabled={off}
                  aria-pressed={edge || inside}
                  aria-label={`${dayName.format(noon(date))}${why ? ` (${why})` : ''}`}
                  onClick={() => pick(date)}
                  className={cn(
                    'nsm:aspect-square nsm:min-h-10 nsm:rounded-theme nsm:tabular-nums nsm:transition nsm:focus-visible:outline-2 nsm:focus-visible:outline-primary',
                    off ? 'nsm:cursor-not-allowed nsm:text-muted/50 nsm:line-through' : 'nsm:hover:bg-soft',
                    inside && 'nsm:bg-brand-soft nsm:text-ink',
                    edge && 'nsm:bg-primary nsm:font-bold nsm:text-on-primary nsm:hover:bg-primary',
                  )}
                >
                  {Number(date.slice(8))}
                </button>
              )
            })}
          </div>
        </div>
      ) : (
        <p className="nsm:text-sm nsm:text-muted">{labels.loading}</p>
      )}

      {first ? (
        <dl className="nsm:grid nsm:grid-cols-2 nsm:gap-3 nsm:text-sm">
          <div>
            <dt className="nsm:text-muted">{labels.from}</dt>
            <dd className="nsm:font-bold">
              {at(first, terms.check_in_time)}
            </dd>
          </div>
          <div>
            <dt className="nsm:text-muted">{labels.to}</dt>
            <dd className="nsm:font-bold">{last ? at(last, terms.check_out_time) : '—'}</dd>
          </div>
        </dl>
      ) : null}

      {quoted.state === 'loading' ? (
        <p className="nsm:text-sm nsm:text-muted" role="status">
          {labels.loading}
        </p>
      ) : null}
      {quoted.state === 'failed' ? (
        <div className="nsm:flex nsm:items-center nsm:gap-3 nsm:text-sm nsm:text-accent-text" role="alert">
          <span>{labels.failed}</span>
          <button type="button" className="nsm:font-bold nsm:underline" onClick={() => first && last && void quote(first, last, unit)}>
            {labels.retry}
          </button>
        </div>
      ) : null}
      {current && !current.available && current.reason ? (
        <p role="alert" className="nsm:rounded-theme nsm:bg-soft nsm:px-4 nsm:py-3 nsm:text-sm nsm:text-accent-text">
          {labels.reasons[current.reason]}
          {current.reason === 'too_short' || current.reason === 'too_long'
            ? ` ${fill(labels.limits, { min: current.terms.min_units, max: current.terms.max_units })}`
            : ''}
        </p>
      ) : null}

      {current?.available && current.price_amount !== null ? (
        <div className="nsm:flex nsm:flex-col nsm:gap-3 nsm:rounded-theme nsm:border nsm:border-line/60 nsm:bg-brand-soft nsm:p-4" data-testid="nsm-rental-quote">
          <p className="nsm:flex nsm:items-baseline nsm:justify-between nsm:gap-3">
            <span className="nsm:text-sm">{fill(night ? labels.nights : labels.days, { n: current.units_count ?? 0 })}</span>
            <span className="nsm:text-xl nsm:font-bold">{money(current.price_amount)}</span>
          </p>
          {current.breakdown && current.breakdown.units.length > 1 ? (
            <details className="nsm:text-sm">
              <summary className="nsm:cursor-pointer nsm:text-muted">{labels.breakdown}</summary>
              <ul className="nsm:mt-2 nsm:flex nsm:flex-col nsm:gap-1">
                {current.breakdown.units.map((u) => (
                  <li key={u.date} className="nsm:flex nsm:justify-between nsm:gap-3">
                    <span>{dayName.format(noon(u.date))}</span>
                    <span className="nsm:tabular-nums">{money(u.price_amount)}</span>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
          <ul className="nsm:flex nsm:flex-col nsm:gap-1 nsm:text-sm nsm:text-muted">
            <li>{fill(labels.checkIn, { time: current.terms.check_in_time })}</li>
            <li>{fill(labels.checkOut, { time: current.terms.check_out_time })}</li>
            {current.terms.grace_minutes > 0 ? <li>{fill(labels.grace, { minutes: current.terms.grace_minutes })}</li> : null}
            {current.terms.security_deposit_amount > 0 ? (
              <li className="nsm:text-ink">{fill(labels.deposit, { amount: money(current.terms.security_deposit_amount) })}</li>
            ) : null}
            {current.terms.id_check === 'shown_at_pickup' ? <li className="nsm:text-ink">{labels.idCheck}</li> : null}
          </ul>
        </div>
      ) : null}

      {units && units.length > 0 ? (
        <fieldset className="nsm:flex nsm:flex-col nsm:gap-2">
          <legend className="nsm:mb-1 nsm:text-sm nsm:font-bold">{labels.chooseUnit}</legend>
          {units.map((u) => (
            <label key={u.id} className="nsm:flex nsm:items-center nsm:gap-3 nsm:rounded-theme nsm:border nsm:border-line nsm:px-4 nsm:py-3 nsm:has-checked:border-primary">
              <input
                type="radio"
                name="rental_unit"
                value={u.id}
                checked={unit === u.id}
                onChange={() => {
                  setUnit(u.id)
                  if (first && last) void quote(first, last, u.id)
                }}
              />
              <span>{u.public_name?.[locale] || u.public_name?.ar || u.public_name?.en}</span>
            </label>
          ))}
        </fieldset>
      ) : null}

      <button
        type="button"
        disabled={!current?.available || (!!units?.length && !unit)}
        onClick={book}
        className="nsm:inline-flex nsm:min-h-12 nsm:w-full nsm:items-center nsm:justify-center nsm:rounded-theme nsm:bg-brand nsm:px-7 nsm:font-bold nsm:text-on-primary nsm:shadow-brand nsm:transition nsm:disabled:cursor-not-allowed nsm:disabled:bg-soft-2 nsm:disabled:text-muted nsm:disabled:shadow-none"
      >
        {labels.book}
      </button>
      <p aria-live="polite" className="nsm:min-h-5 nsm:text-sm nsm:text-accent-text">
        {note}
      </p>
    </section>
  )
}
