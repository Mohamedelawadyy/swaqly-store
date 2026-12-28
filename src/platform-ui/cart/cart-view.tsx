'use client'

import { storageScope } from '@/core/shared/storage'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CartLine, QuoteLive } from '@/core/contract'
import {
  clearCoupon,
  itemKey,
  keyOfLine,
  lineKey,
  lineRoom,
  MAX_LINE_QUANTITY,
  readCart,
  readCoupon,
  removeLines,
  saveCoupon,
  setLineQuantity,
  subscribeCart,
  type LineKey,
} from '@/core/modules/cart'
import { fetchQuote, isLeftOut, priceCart, type PricedCart } from '@/core/modules/checkout'
import { localizedHref, type Locale } from '@/core/shared/i18n'
import { formatMoney } from '@/core/shared/money'
import { InputProblems, inputLabels, LineAnswers } from '../line-inputs'
import { codeNoteOf, DiscountRows, LineOffer, PairedProducts } from '../offers'
import type { CartCopy } from './copy'

/*
 * The cart (spec 2026-12-14 §7): lines from the browser, every amount from the backend's quote. Changes are saved at
 * once and priced after a short pause; an answer to an older request is dropped.
 */

const DEBOUNCE_MS = 400

type Props = {
  apiUrl: string
  store: string
  locale: Locale
  deviceId: string | null
  copy: CartCopy
  /** The store's coupons capability (GET /storefront/store): off = no coupon box, and a saved code is not sent. */
  coupons: boolean
  /** store.order_protection.max_quantity_per_item: the most of one product or option in the cart (0 = no limit). */
  maxPerItem?: number
}
type QuoteItem = QuoteLive['items'][number]
type Known = Pick<QuoteItem, 'name' | 'options' | 'image'> & { labels: Record<string, string> }

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''))

export function CartView({ apiUrl, store, locale, deviceId, copy, coupons, maxPerItem = 0 }: Props) {
  const [lines, setLines] = useState<CartLine[] | null>(null)
  const [priced, setPriced] = useState<PricedCart | null>(null)
  const [busy, setBusy] = useState(false)
  const [couponInput, setCouponInput] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null)
  const [couponError, setCouponError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState(false)
  const [announce, setAnnounce] = useState('')
  /** code_state not_applied (why the code went unused) or code_saves_more (it replaced the offers). */
  const [codeNote, setCodeNote] = useState<string | null>(null)

  /** Names and pictures from earlier answers, for a line the latest answer left out (unavailable now). */
  const [known, setKnown] = useState<Record<string, Known>>({})
  const requestId = useRef(0)
  const ownWrite = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const headings = useRef(new Map<string, HTMLHeadingElement>())
  const titleRef = useRef<HTMLHeadingElement>(null)
  const focusAfterRemove = useRef<string | null>(null)

  const host = () => storageScope(window)
  const money = useCallback((minor: number, currency: string) => formatMoney(minor, currency, locale), [locale])

  /** Saves through the cart store without the store's own change event pricing the cart a second time. */
  const own = <T,>(write: () => T): T => {
    ownWrite.current = true
    try {
      return write()
    } finally {
      ownWrite.current = false
    }
  }

  const price = useCallback(
    async (current: CartLine[], coupon: string | null, opts: { couponJustTried?: boolean } = {}) => {
      // A direct reprice supersedes a pending debounced one: its snapshot of lines and coupon is now old.
      if (timer.current) {
        clearTimeout(timer.current)
        timer.current = null
      }
      const id = ++requestId.current
      setBusy(true)
      const result = await priceCart(current, coupon, (body) =>
        fetchQuote({ apiUrl, store, locale, deviceId: deviceId ?? undefined }, body),
      )
      if (id !== requestId.current) return
      setBusy(false)

      if (result.status === 'priced') {
        const seen = Object.fromEntries(
          result.quote.items.map((i) => [lineKey(i), { name: i.name, options: i.options, image: i.image, labels: inputLabels(i.inputs ?? []) }]),
        )
        setKnown((before) => ({ ...before, ...seen }))
        const note = codeNoteOf(result.quote, coupon && !result.couponIssue ? coupon : null, copy)
        setCodeNote(note)
        const lowered = Object.entries(result.quantities)
        if (lowered.length) {
          own(() => {
            for (const [key, quantity] of lowered) {
              const line = current.find((l) => lineKey(l) === key)
              if (line) setLineQuantity(window, host(), keyOfLine(line), quantity)
            }
          })
          setLines(readCart(window, host()))
          setAnnounce(fill(copy.quantityReduced, { n: lowered[0]![1] }))
        } else {
          const unused = result.quote.code_state === 'not_applied' && note
          setAnnounce(opts.couponJustTried && !result.couponIssue ? (unused ? note : copy.couponApplied) : copy.totalUpdated)
        }
      }
      if ((result.status === 'priced' || result.status === 'all_unavailable') && coupon) {
        if (result.couponIssue) {
          if (!own(() => clearCoupon(window, host()))) setSaveError(true)
          setAppliedCoupon(null)
          setCouponError(result.couponIssue.message)
        } else if (result.status === 'priced') {
          if (!own(() => saveCoupon(window, host(), coupon))) setSaveError(true)
          setAppliedCoupon(coupon)
          setCouponError(null)
        }
      }
      setPriced(result)
    },
    [apiUrl, store, locale, deviceId, copy],
  )

  const schedule = useCallback(
    (current: CartLine[], coupon: string | null) => {
      if (timer.current) clearTimeout(timer.current)
      setBusy(true)
      // Bumped now, so an answer still on its way for the old quantities is dropped.
      requestId.current++
      timer.current = setTimeout(() => void price(current, coupon), DEBOUNCE_MS)
    },
    [price],
  )

  // First read, and changes from other tabs (or other islands on this page). With the store's coupons off, a code saved
  // earlier is left in the browser (it works again if they come back) but never shown or sent.
  useEffect(() => {
    const savedCoupon = () => (coupons ? readCoupon(window, storageScope(window)) : null)
    const coupon = savedCoupon()
    const current = readCart(window, storageScope(window))
    /* eslint-disable react-hooks/set-state-in-effect -- the browser's cart is only readable after hydration */
    setLines(current)
    setAppliedCoupon(coupon)
    setCouponInput(coupon ?? '')
    /* eslint-enable react-hooks/set-state-in-effect */
    void price(current, coupon)
    const stop = subscribeCart(window, storageScope(window), (next) => {
      if (ownWrite.current) return
      const nextCoupon = savedCoupon()
      setLines(next)
      setAppliedCoupon(nextCoupon)
      void price(next, nextCoupon)
    })
    return () => {
      stop()
      if (timer.current) clearTimeout(timer.current)
    }
  }, [price, coupons])

  // After a remove: the next line's heading, or the page title when none is left.
  useEffect(() => {
    if (focusAfterRemove.current === null) return
    const target = headings.current.get(focusAfterRemove.current) ?? titleRef.current
    focusAfterRemove.current = null
    target?.focus()
  }, [lines])

  const changeQuantity = (line: CartLine, quantity: number) => {
    const saved = own(() => setLineQuantity(window, host(), keyOfLine(line), quantity, maxPerItem))
    if (!saved.ok) {
      setSaveError(true)
      return
    }
    setSaveError(false)
    setLines(saved.lines)
    schedule(saved.lines, appliedCoupon)
  }

  const remove = (keys: LineKey[]) => {
    if (!lines) return
    const removed = new Set(keys.map(lineKey))
    const index = lines.findIndex((l) => removed.has(lineKey(l)))
    const saved = own(() => removeLines(window, host(), keys))
    if (!saved.ok) {
      setSaveError(true)
      return
    }
    setSaveError(false)
    const next = saved.lines[index] ?? saved.lines[saved.lines.length - 1]
    focusAfterRemove.current = next ? lineKey(next) : ''
    setLines(saved.lines)
    void price(saved.lines, appliedCoupon)
  }

  const applyCoupon = (event: React.FormEvent) => {
    event.preventDefault()
    const code = couponInput.trim()
    if (!code || !lines) return
    setCouponError(null)
    void price(readCart(window, host()), code, { couponJustTried: true })
  }

  const removeCoupon = () => {
    if (!own(() => clearCoupon(window, host()))) {
      setSaveError(true)
      return
    }
    setAppliedCoupon(null)
    setCouponInput('')
    if (lines) void price(readCart(window, host()), null)
  }

  const issues = priced && (priced.status === 'priced' || priced.status === 'all_unavailable') ? priced.issues : {}
  const quote = priced?.status === 'priced' ? priced.quote : null
  const items = useMemo(() => new Map((quote?.items ?? []).map((i) => [lineKey(i), i])), [quote])
  const unavailable = (lines ?? []).filter((l) => isLeftOut(issues[lineKey(l)]))

  if (lines === null || (priced === null && lines.length > 0)) {
    return <p className="plt-cart__loading" data-plt-waiting="">{copy.loading}</p>
  }

  if (lines.length === 0) {
    return (
      <div className="plt-cart plt-cart--empty">
        <h1 ref={titleRef} tabIndex={-1} className="plt-cart__title">
          {copy.title}
        </h1>
        <p>{copy.empty}</p>
        <a className="plt-button" href={localizedHref(locale, '/')}>
          {copy.backToShop}
        </a>
      </div>
    )
  }

  const windingDown = priced?.status === 'winding_down'
  const failed = priced?.status === 'failed'
  const minOrderLeft = quote?.min_order_remaining?.state === 'remaining' ? quote.min_order_remaining.amount : 0
  const freeShippingLeft =
    quote?.free_shipping_remaining?.state === 'remaining' ? quote.free_shipping_remaining.amount : 0
  const canCheckout = !!quote && !busy && unavailable.length === 0 && quote.can_place !== false && minOrderLeft === 0
  const count = lines.reduce((sum, l) => sum + l.quantity, 0)
  const codeUnused = quote?.code_state === 'not_applied'

  return (
    <div className="plt-cart">
      <h1 ref={titleRef} tabIndex={-1} className="plt-cart__title">
        {copy.title} ({count})
      </h1>
      <p role="status" aria-live="polite" className="plt-sr-only">
        {announce}
      </p>
      {saveError ? (
        <p role="alert" className="plt-alert">
          {copy.cantSave}
        </p>
      ) : null}

      <div className="plt-cart__layout">
        <ul className="plt-cart__lines">
          {lines.map((line) => {
            const key = lineKey(line)
            const item = items.get(key)
            const info: Known | undefined = (item ? { ...item, labels: inputLabels(item.inputs ?? []) } : undefined) ?? known[key]
            const issue = issues[key]
            const isUnavailable = isLeftOut(issue)
            const name = info?.name ?? copy.unavailableName
            const options = Object.values(info?.options ?? {}).join(' · ')
            const room = lineRoom(lines, keyOfLine(line), maxPerItem)
            // The store's limit reached for this product or option (its lines together), not the line's own 99.
            const atStoreLimit =
              maxPerItem > 0 &&
              room < MAX_LINE_QUANTITY &&
              lines.reduce((sum, l) => (itemKey(l) === itemKey(line) ? sum + l.quantity : sum), 0) >= maxPerItem
            return (
              <li key={key} className={isUnavailable ? 'plt-line plt-line--off' : 'plt-line'} aria-busy={busy}>
                {info?.image ? (
                  <img className="plt-line__image" src={info.image} alt="" width={80} height={80} />
                ) : (
                  <span className="plt-line__image" aria-hidden="true" />
                )}
                <div className="plt-line__body">
                  <h2
                    className="plt-line__name"
                    tabIndex={-1}
                    ref={(el) => {
                      if (el) headings.current.set(key, el)
                      else headings.current.delete(key)
                    }}
                  >
                    {name}
                  </h2>
                  {options ? <p className="plt-line__options">{options}</p> : null}
                  {item && !windingDown ? (
                    <LineOffer item={item} words={copy} money={(minor) => money(minor, quote!.currency)} />
                  ) : null}
                  {item ? <LineAnswers inputs={item.inputs ?? []} words={copy} money={(minor) => money(minor, quote!.currency)} /> : null}
                  {issue?.kind === 'unavailable' ? <p className="plt-line__issue">{copy.unavailable}</p> : null}
                  {issue?.kind === 'today_out' ? (
                    <p className="plt-line__issue">{issue.closed ? copy.dayClosed : copy.soldOutToday}</p>
                  ) : null}
                  {issue?.kind === 'inputs' ? <InputProblems problems={issue.problems} labels={info?.labels ?? {}} words={copy} /> : null}
                  {issue?.kind === 'reduced' ? (
                    <p className="plt-line__issue">{fill(copy.onlyLeft, { n: issue.to })}</p>
                  ) : null}
                  {issue?.kind === 'store_limit' ? (
                    <p className="plt-line__issue">{fill(copy.storeLimit, { n: issue.limit })}</p>
                  ) : atStoreLimit && !isUnavailable ? (
                    <p className="plt-line__note">{fill(copy.storeLimit, { n: maxPerItem })}</p>
                  ) : null}
                  {!isUnavailable ? (
                    <div className="plt-line__row">
                      {item && !windingDown ? (
                        <span className="plt-line__unit">
                          <span className="plt-sr-only">{copy.unitPrice} </span>
                          {money(item.unit_amount, quote!.currency)}
                        </span>
                      ) : null}
                      <div className="plt-qty">
                        <button
                          type="button"
                          className="plt-qty__btn"
                          aria-label={fill(copy.decreaseLabel, { name })}
                          disabled={line.quantity <= 1}
                          onClick={() => changeQuantity(line, line.quantity - 1)}
                        >
                          −
                        </button>
                        <span className="plt-qty__value" aria-label={fill(copy.quantityLabel, { name })}>
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          className="plt-qty__btn"
                          aria-label={fill(copy.increaseLabel, { name })}
                          disabled={line.quantity >= room}
                          onClick={() => changeQuantity(line, line.quantity + 1)}
                        >
                          +
                        </button>
                      </div>
                      {item && !windingDown ? (
                        <span className="plt-line__total">{money(item.total_amount, quote!.currency)}</span>
                      ) : null}
                    </div>
                  ) : null}
                  <button
                    type="button"
                    className="plt-link"
                    aria-label={fill(copy.removeLabel, { name })}
                    onClick={() => remove([keyOfLine(line)])}
                  >
                    {copy.remove}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>

        <section className="plt-summary" aria-label={copy.summary} aria-busy={busy}>
          {windingDown ? <p className="plt-alert">{copy.windingDown}</p> : null}
          {failed ? (
            <div className="plt-alert">
              <p>{priced.message || copy.failed}</p>
              <button
                type="button"
                className="plt-button plt-button--quiet"
                onClick={() => void price(lines, appliedCoupon)}
              >
                {copy.retry}
              </button>
            </div>
          ) : null}

          {quote ? (
            <dl className="plt-summary__rows">
              <div data-testid="plt-subtotal">
                <dt>{copy.subtotal}</dt>
                <dd>{money(quote.subtotal_amount, quote.currency)}</dd>
              </div>
              <DiscountRows quote={quote} fallback={copy.discount} money={(minor) => money(minor, quote.currency)} />
              <div data-testid="plt-shipping">
                <dt>{copy.shipping}</dt>
                <dd>
                  {quote.shipping?.basis === 'flat' ? money(quote.shipping_amount, quote.currency) : copy.shippingLater}
                </dd>
              </div>
              <div data-testid="plt-total" className="plt-summary__total">
                <dt>{copy.total}</dt>
                <dd>{money(quote.total_amount, quote.currency)}</dd>
              </div>
            </dl>
          ) : null}
          {quote && freeShippingLeft > 0 ? (
            <p className="plt-note">
              {fill(copy.freeShippingLeft, { amount: money(freeShippingLeft, quote.currency) })}
            </p>
          ) : null}
          {quote && minOrderLeft > 0 ? (
            <p className="plt-note">{fill(copy.minOrderLeft, { amount: money(minOrderLeft, quote.currency) })}</p>
          ) : null}

          {coupons && !windingDown ? (
            <form className="plt-coupon" onSubmit={applyCoupon}>
              <label htmlFor="plt-coupon">{copy.couponLabel}</label>
              <div className="plt-coupon__row">
                <input
                  id="plt-coupon"
                  className="plt-input"
                  value={couponInput}
                  autoComplete="off"
                  aria-describedby={couponError ? 'plt-coupon-error' : undefined}
                  aria-invalid={couponError ? true : undefined}
                  onChange={(e) => setCouponInput(e.target.value)}
                />
                <button type="submit" className="plt-button plt-button--quiet">
                  {copy.couponApply}
                </button>
              </div>
              {couponError ? (
                <p id="plt-coupon-error" className="plt-field-error">
                  {couponError}
                </p>
              ) : null}
              {appliedCoupon && !couponError && codeUnused ? (
                <p className="plt-note" role="status">
                  {codeNote}{' '}
                  <button type="button" className="plt-link" onClick={removeCoupon}>
                    {copy.couponRemove}
                  </button>
                </p>
              ) : null}
              {appliedCoupon && !couponError && !codeUnused ? (
                <p className="plt-note">
                  {copy.couponApplied}: <bdi>{appliedCoupon}</bdi>{' '}
                  <button type="button" className="plt-link" onClick={removeCoupon}>
                    {copy.couponRemove}
                  </button>
                </p>
              ) : null}
            </form>
          ) : null}
          {codeNote && !codeUnused ? <p className="plt-note">{codeNote}</p> : null}

          {unavailable.length > 0 ? (
            <div className="plt-note">
              <p>{copy.removeUnavailableHint}</p>
              <button
                type="button"
                className="plt-button plt-button--quiet"
                onClick={() => remove(unavailable.map(keyOfLine))}
              >
                {copy.removeUnavailable}
              </button>
            </div>
          ) : null}

          {canCheckout ? (
            <a className="plt-button plt-button--wide" href={localizedHref(locale, '/checkout')}>
              {copy.checkout}
            </a>
          ) : (
            <button type="button" className="plt-button plt-button--wide" disabled>
              {copy.checkout}
            </button>
          )}
        </section>
      </div>
      {quote && !windingDown ? (
        <PairedProducts
          cards={quote.frequently_bought_together}
          locale={locale}
          words={copy}
          money={money}
        />
      ) : null}
    </div>
  )
}
