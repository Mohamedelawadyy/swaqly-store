'use client'

import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import type { PublicOrder, StorefrontReviewsConfig } from '@/core/contract/curated'
import { answerConfirmation, trackOrder } from '@/core/modules/checkout'
import { localizedHref, type Locale } from '@/core/shared/i18n'
import { formatMoney } from '@/core/shared/money'
import { LineAnswers } from '../line-inputs'
import type { OrderCopy } from './copy'
import { ExchangeRequests } from './exchange-requests'
import { RentalExtend } from './rental-extend'
import { RentalFacts } from './rental-facts'
import { ServiceBooking } from './service-booking'
import { endedAs, orderSteps } from './order-steps'

/*
 * The order page (spec 2026-12-15 §7): thanks right after ordering (?placed=1), and tracking afterwards. The order is
 * fetched from the browser by its token. Every amount is the order's own; what is left to pay is due_amount.
 * The number + phone lookup passes the order it found instead (access 'lookup'): read only, no link and no actions.
 */

/** «قيّم مشترياتك» and the review form: loaded only for a delivered order of a store that takes reviews. */
const OrderReviews = lazy(() => import('./order-reviews').then((m) => ({ default: m.OrderReviews })))

type Props = {
  apiUrl: string
  store: string
  locale: Locale
  deviceId: string | null
  /** null: the lookup's order, given in `order`. */
  token: string | null
  /** An order already fetched (the lookup's); not fetched again. */
  order?: PublicOrder | null
  placed: boolean
  copy: OrderCopy
  whatsapp?: string | null
  /** store.reviews; null or off: no reviews section. */
  reviews?: StorefrontReviewsConfig | null
  /** ?review=1 (the reminder link), and ?product= the product to open. */
  review?: boolean
  reviewProduct?: string | null
}

type Phase = { kind: 'loading' } | { kind: 'ready'; order: PublicOrder } | { kind: 'not_found' } | { kind: 'failed' }

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''))

export function OrderView({
  apiUrl,
  store,
  locale,
  deviceId,
  token,
  order: given = null,
  placed,
  copy,
  whatsapp,
  reviews = null,
  review = false,
  reviewProduct = null,
}: Props) {
  const [phase, setPhase] = useState<Phase>(given ? { kind: 'ready', order: given } : { kind: 'loading' })
  const [link, setLink] = useState('')
  const [copyState, setCopyState] = useState<'' | 'copied' | 'failed'>('')
  const [asking, setAsking] = useState(false)
  const [answering, setAnswering] = useState(false)
  const [answerNote, setAnswerNote] = useState('')

  const ctx = useMemo(
    () => ({ apiUrl, store, locale, deviceId: deviceId ?? undefined }),
    [apiUrl, store, locale, deviceId],
  )

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!token) return
      setPhase({ kind: 'loading' })
      const result = await trackOrder(ctx, token, signal)
      if (signal?.aborted) return
      if (result.ok) setPhase({ kind: 'ready', order: result.data })
      else setPhase({ kind: result.status === 404 ? 'not_found' : 'failed' })
    },
    [ctx, token],
  )

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    // The tracking link without ?placed=1: opened later, it should track, not thank again.
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- the page's own address is only known in the browser */
    setLink(`${location.origin}${location.pathname}`)
    void load(controller.signal)
    return () => controller.abort()
  }, [load, token])

  const money = (minor: number, currency: string) => formatMoney(minor, currency, locale)
  /** A menu store's delivery slot, on the store's clock as the instants carry it (their own offset). */
  const slotOf = (o: { slot_starts_at?: string | null; slot_ends_at?: string | null }) => {
    if (!o.slot_starts_at) return null
    const day = o.slot_starts_at.slice(0, 10)
    const [y, m, d] = day.split('-').map(Number)
    const date = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(
      Date.UTC(y!, m! - 1, d!, 12),
    )
    const from = o.slot_starts_at.slice(11, 16)
    const to = o.slot_ends_at?.slice(11, 16)
    return `${date}${locale === 'ar' ? '، ' : ', '}${from}${to ? `–${to}` : ''}`
  }
  const date = (iso: string) => {
    const d = new Date(iso)
    return Number.isNaN(d.getTime())
      ? ''
      : new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(d)
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link || `${location.origin}${location.pathname}`)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }

  const answer = async (choice: 'confirm' | 'decline') => {
    if (!token) return
    setAnswering(true)
    setAnswerNote('')
    const result = await answerConfirmation(ctx, token, choice)
    setAnswering(false)
    setAsking(false)
    if (!result.ok) {
      setAnswerNote(copy.answerFailed)
      return
    }
    setPhase({ kind: 'ready', order: result.data.order })
    // marked_*: the store had already recorded that answer for the shopper; it reads the same to them.
    const outcome = result.data.outcome
    setAnswerNote(
      outcome === 'confirmed' || outcome === 'marked_confirmed'
        ? copy.answerConfirmed
        : outcome === 'declined' || outcome === 'marked_declined'
          ? copy.answerDeclined
          : copy.lateAnswer,
    )
  }

  const home = localizedHref(locale, '/')

  if (phase.kind === 'loading') {
    return (
      <div className="plt-page plt-order" aria-busy="true" data-plt-waiting="">
        <p className="plt-sr-only" role="status">
          {copy.loading}
        </p>
        <div className="plt-order__head plt-skel" style={{ height: '9rem' }} />
        <div className="plt-order__card plt-skel" style={{ height: '5.5rem' }} />
        <div className="plt-order__card plt-skel" style={{ height: '7rem' }} />
        <div className="plt-order__grid">
          <div className="plt-order__card plt-skel" style={{ height: '14rem' }} />
          <div className="plt-order__card plt-skel" style={{ height: '14rem' }} />
        </div>
      </div>
    )
  }

  if (phase.kind === 'not_found' || phase.kind === 'failed') {
    return (
      <div className="plt-page plt-order plt-cart--empty">
        <p role="alert">{phase.kind === 'not_found' ? copy.notFound : copy.failed}</p>
        {phase.kind === 'failed' ? (
          <button type="button" className="plt-button" onClick={() => void load()}>
            {copy.retry}
          </button>
        ) : (
          <a className="plt-button" href={home}>
            {copy.backHome}
          </a>
        )}
      </div>
    )
  }

  const order = phase.order
  // The lookup's order: shown, but nothing can be done from it (the tracking link can).
  const readOnly = !token || order.access === 'lookup'
  const steps = orderSteps(order)
  const ended = endedAs(order)
  const currency = order.currency
  const address = order.shipping_address
  const slotText = slotOf(order)
  // As it was shown when the order was placed (backend reply 2026-12-25 §5.1): right even if the store later moves.
  const method = order.shipping_method ?? null
  const point = method?.kind === 'pickup' ? method.pickup_point : null
  const pointText = point ? [point.name_text, point.address].filter((p) => p && p.trim()).join(' — ') : ''
  const methodName =
    method && (method.kind === 'delivery' || method.kind === 'express') ? (method.name_text ?? method.name?.[locale] ?? '') : ''
  const addressText = address
    ? [
        address.street,
        address.building,
        address.area,
        address.city,
        address.region_name?.[locale] ?? null,
        address.notes,
      ]
        .filter((part): part is string => typeof part === 'string' && part.trim() !== '')
        .join(locale === 'ar' ? '، ' : ', ')
    : ''

  return (
    <div className="plt-page plt-order">
      <header className="plt-order__head">
        <h1 className="plt-cart__title plt-order__title">
          {placed
            ? fill(copy.thanks, { name: order.customer_name ?? '' })
            : fill(copy.orderTitle, { number: order.number })}
        </h1>
        {placed ? <p className="plt-order__lead">{copy.thanksNote}</p> : null}
        <div className="plt-order__meta">
          <span className="plt-order__number" dir="ltr">
            #{order.number}
          </span>
          <span className="plt-note">
            {copy.placedOn}{' '}
            <time data-testid="plt-order-date" dateTime={order.placed_at}>
              {date(order.placed_at)}
            </time>
          </span>
          <span className={`plt-badge plt-badge--${order.status}`} data-testid="plt-order-status">
            <span className="plt-sr-only">{copy.statusLabel}: </span>
            {copy.status[order.status] ?? order.status}
          </span>
        </div>
      </header>

      {readOnly ? null : (
        <section className="plt-order__card plt-order__link" aria-labelledby="plt-order-link">
          <h2 id="plt-order-link" className="plt-order__h2">
            {copy.linkTitle}
          </h2>
          <div className="plt-coupon__row">
            <input
              className="plt-input"
              readOnly
              dir="ltr"
              value={link}
              aria-labelledby="plt-order-link"
              onFocus={(e) => e.target.select()}
            />
            <button type="button" className="plt-button plt-button--quiet" onClick={() => void copyLink()}>
              {copy.copyLink}
            </button>
          </div>
          <p className="plt-note" role="status" aria-live="polite">
            {copyState === 'copied' ? copy.copied : copyState === 'failed' ? copy.copyFailed : copy.linkHint}
          </p>
        </section>
      )}

      {!readOnly && order.confirmation_answer_state === 'open' ? (
        <section className="plt-order__card plt-order__ask" aria-labelledby="plt-order-ask">
          <h2 id="plt-order-ask" className="plt-order__h2">
            {copy.askConfirm}
          </h2>
          {asking ? (
            <>
              <p>{copy.areYouSure}</p>
              <div className="plt-order__actions">
                <button
                  type="button"
                  className="plt-button plt-button--danger"
                  disabled={answering}
                  onClick={() => void answer('decline')}
                >
                  {copy.yesDecline}
                </button>
                <button
                  type="button"
                  className="plt-button plt-button--quiet"
                  disabled={answering}
                  onClick={() => setAsking(false)}
                >
                  {copy.no}
                </button>
              </div>
            </>
          ) : (
            <div className="plt-order__actions">
              <button type="button" className="plt-button" disabled={answering} onClick={() => void answer('confirm')}>
                {copy.confirmOrder}
              </button>
              <button
                type="button"
                className="plt-button plt-button--quiet"
                disabled={answering}
                onClick={() => setAsking(true)}
              >
                {copy.declineOrder}
              </button>
            </div>
          )}
        </section>
      ) : null}
      <p className="plt-order__answer" role="status" aria-live="polite">
        {answerNote}
      </p>

      <section className="plt-order__card">
        <ol className="plt-order-steps" aria-label={copy.stepsLabel}>
          {steps.map((step) => (
            <li
              key={step.key}
              className={`plt-order-steps__item plt-order-steps__item--${step.state}`}
              aria-current={step.state === 'current' ? 'step' : undefined}
            >
              <span className="plt-order-steps__dot" aria-hidden="true" />
              <span className="plt-order-steps__label">{copy.steps[step.key]}</span>
              {step.at && step.state !== 'todo' ? (
                <time className="plt-order-steps__at" dateTime={step.at}>
                  {date(step.at)}
                </time>
              ) : null}
            </li>
          ))}
        </ol>
        {ended ? <p className={`plt-badge plt-badge--${ended} plt-order-steps__ended`}>{copy.status[ended]}</p> : null}
        {order.status === 'ready_for_pickup' ? <p className="plt-note">{copy.readyForPickup}</p> : null}
      </section>

      {order.booking?.rental ? (
        <RentalFacts
          booking={order.booking}
          rental={order.booking.rental}
          locale={locale}
          copy={copy}
          money={money}
          extend={
            !readOnly &&
            order.booking.rental.role === 'first' &&
            order.booking.state === 'booked' &&
            !order.booking.rental.handed_back_at ? (
              <RentalExtend
                orderNumber={order.number}
                rental={order.booking.rental}
                timeZone={order.booking.time_zone || 'Africa/Cairo'}
                ctx={ctx}
                locale={locale}
                copy={copy}
                money={money}
                onReload={() => {
                  if (token) void trackOrder(ctx, token).then((r) => r.ok && setPhase({ kind: 'ready', order: r.data }))
                }}
              />
            ) : null
          }
        />
      ) : order.booking ? (
        <ServiceBooking
          booking={order.booking}
          productId={order.items[0]?.product_id ?? null}
          token={token}
          readOnly={readOnly}
          ctx={ctx}
          locale={locale}
          copy={copy}
          onOrder={(next) => setPhase({ kind: 'ready', order: next })}
          onReload={() => {
            if (token) void trackOrder(ctx, token).then((r) => r.ok && setPhase({ kind: 'ready', order: r.data }))
          }}
        />
      ) : null}

      <ExchangeRequests
        order={order}
        token={token}
        readOnly={readOnly}
        ctx={ctx}
        locale={locale}
        copy={copy}
        money={money}
        date={date}
        onOrder={(next) => setPhase({ kind: 'ready', order: next })}
        // Read again in place: the page stays, so the note about why stays with it.
        onReload={() => {
          if (token) void trackOrder(ctx, token).then((r) => r.ok && setPhase({ kind: 'ready', order: r.data }))
        }}
      />

      {token && !readOnly && order.status === 'delivered' && reviews?.enabled ? (
        <Suspense fallback={null}>
          <OrderReviews
            ctx={ctx}
            locale={locale}
            token={token}
            orderNumber={order.number}
            orderProductIds={order.items.flatMap((i) => (i.product_id ? [i.product_id] : []))}
            settings={reviews}
            open={{ review, product: reviewProduct }}
          />
        </Suspense>
      ) : null}

      <div className="plt-order__grid">
        <section className="plt-order__card" aria-labelledby="plt-order-items">
          <h2 id="plt-order-items" className="plt-order__h2">
            {copy.items}
          </h2>
          <ul className="plt-mini-lines">
            {order.items.map((item, i) => {
              const options = Object.values(item.options ?? {}).join(' · ')
              return (
                <li key={`${item.product_id ?? 'x'}-${i}`} className="plt-mini-line">
                  <span className="plt-mini-line__media">
                    {item.image ? <img src={item.image} alt="" width={56} height={56} /> : null}
                    <span className="plt-mini-line__qty" dir="ltr">
                      {item.quantity}
                    </span>
                  </span>
                  <span className="plt-mini-line__body">
                    <span className="plt-mini-line__name">{item.name}</span>
                    {options ? <span className="plt-mini-line__options">{options}</span> : null}
                    {/* Hidden (null) on a lookup's read-only view. */}
                    <LineAnswers inputs={item.inputs ?? []} words={copy} money={(minor) => money(minor, currency)} />
                    <span className="plt-mini-line__options" dir="ltr">
                      {item.quantity} × {money(item.unit_amount, currency)}
                    </span>
                    {item.returned_quantity > 0 ? (
                      <span className="plt-line__issue">{fill(copy.returned, { n: item.returned_quantity })}</span>
                    ) : null}
                  </span>
                  <span className="plt-mini-line__total">{money(item.total_amount, currency)}</span>
                </li>
              )
            })}
          </ul>

          <h2 className="plt-order__h2 plt-sr-only">{copy.amounts}</h2>
          <dl className="plt-summary__rows plt-order__amounts">
            <div>
              <dt>{copy.subtotal}</dt>
              <dd>{money(order.subtotal_amount, currency)}</dd>
            </div>
            {order.discount_amount > 0 ? (
              <div>
                <dt>{order.coupon_code ? fill(copy.discountWithCode, { code: order.coupon_code }) : copy.discount}</dt>
                <dd>−{money(order.discount_amount, currency)}</dd>
              </div>
            ) : null}
            {order.shipping_address ? (
              <div>
                <dt>{copy.shipping}</dt>
                <dd>{order.shipping_amount === 0 ? copy.shippingFree : money(order.shipping_amount, currency)}</dd>
              </div>
            ) : null}
            <div data-testid="plt-order-total">
              <dt>{copy.total}</dt>
              <dd>{money(order.total_amount, currency)}</dd>
            </div>
            {order.prepaid_amount > 0 ? (
              <div>
                <dt>{copy.prepaid}</dt>
                <dd>−{money(order.prepaid_amount, currency)}</dd>
              </div>
            ) : null}
            {order.credit_amount > 0 ? (
              <div>
                <dt>{copy.credit}</dt>
                <dd>−{money(order.credit_amount, currency)}</dd>
              </div>
            ) : null}
            {order.collected_amount > 0 ? (
              <div>
                <dt>{copy.collected}</dt>
                <dd>−{money(order.collected_amount, currency)}</dd>
              </div>
            ) : null}
            {order.due_amount > 0 ? (
              <div data-testid="plt-order-due" className="plt-summary__total">
                <dt>{copy.due}</dt>
                <dd>{money(order.due_amount, currency)}</dd>
              </div>
            ) : (
              <div className="plt-summary__total plt-order__paid">
                <dt>{copy.paidInFull}</dt>
                <dd aria-hidden="true">✓</dd>
              </div>
            )}
          </dl>
          {order.points_earned > 0 ? (
            <p className="plt-order__points">{fill(copy.points, { n: order.points_earned })}</p>
          ) : null}
        </section>

        <section className="plt-order__card" aria-labelledby="plt-order-delivery">
          <h2 id="plt-order-delivery" className="plt-order__h2">
            {copy.delivery}
          </h2>
          <dl className="plt-order__facts">
            <div>
              <dt>{copy.payment}</dt>
              <dd>
                {copy.cod} · {copy.paymentStatus[order.payment_status] ?? order.payment_status}
              </dd>
            </div>
            {methodName ? (
              <div>
                <dt>{copy.deliveryMethod}</dt>
                <dd>{methodName}</dd>
              </div>
            ) : null}
            {pointText ? (
              <div data-testid="plt-order-pickup">
                <dt>{copy.pickupFrom}</dt>
                <dd>{pointText}</dd>
              </div>
            ) : null}
            {slotText ? (
              <div>
                <dt>{copy.deliveryTime}</dt>
                <dd>{slotText}</dd>
              </div>
            ) : null}
            {/* A pickup still carries the address it was asked for (backend gap): where to collect is what counts. */}
            {addressText && !pointText ? (
              <div>
                <dt>{copy.address}</dt>
                <dd>{addressText}</dd>
              </div>
            ) : null}
            {order.customer_notes ? (
              <div>
                <dt>{copy.notes}</dt>
                <dd>{order.customer_notes}</dd>
              </div>
            ) : null}
          </dl>
        </section>
      </div>

      <div className="plt-order__footer">
        <a className="plt-button" href={home}>
          {copy.keepShopping}
        </a>
        {whatsapp ? (
          <a
            className="plt-button plt-button--quiet"
            href={`https://wa.me/${whatsapp.replace(/\D/g, '')}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {copy.whatsapp}
          </a>
        ) : null}
      </div>
    </div>
  )
}
