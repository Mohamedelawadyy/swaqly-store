'use client'

import { useState } from 'react'
import type { ExchangeDifference, PublicOrder, ShopperExchangeRequest } from '@/core/contract/curated'
import { withdrawExchangeRequest } from '@/core/modules/checkout'
import type { RequestContext } from '@/core/shared/http/request-context'
import { localizedHref, type Locale } from '@/core/shared/i18n'
import type { OrderCopy } from './copy'

/*
 * The order's exchange requests on the tracking page (backend reply 2026-12-25 §7.2): where the order stands for an
 * exchange, each request sent with its status, the estimate before the store answers, the new order once accepted,
 * and «take it back» while it waits. No decline reason is shown: only that it was declined.
 * Sending a new request waits on the backend: the tracking order's items carry no order_item_id yet, and the
 * product's other options cannot be read from the order.
 */

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''))

type Props = {
  order: PublicOrder
  token: string | null
  readOnly: boolean
  ctx: RequestContext
  locale: Locale
  copy: OrderCopy
  money: (minor: number, currency: string) => string
  date: (iso: string) => string
  onOrder: (order: PublicOrder) => void
  onReload: () => void
}

function Difference({
  difference,
  currency,
  estimate,
  copy,
  money,
}: {
  difference: ExchangeDifference
  currency: string
  estimate: boolean
  copy: OrderCopy
  money: Props['money']
}) {
  if (difference.direction === 'none' || difference.amount === null || difference.amount === 0)
    return <p className="plt-exchange__money">{copy.exchangeNoDifference}</p>
  const amount = money(difference.amount, currency)
  const words =
    difference.direction === 'collect'
      ? estimate
        ? copy.exchangeCollectAbout
        : copy.exchangeCollect
      : estimate
        ? copy.exchangeRefundAbout
        : copy.exchangeRefund
  return <p className="plt-exchange__money">{fill(words, { amount })}</p>
}

function Request({
  request,
  token,
  readOnly,
  busy,
  locale,
  copy,
  money,
  date,
  onWithdraw,
}: {
  request: ShopperExchangeRequest
  token: string | null
  readOnly: boolean
  busy: boolean
  locale: Locale
  copy: OrderCopy
  money: Props['money']
  date: Props['date']
  onWithdraw: (id: string) => void
}) {
  const [asking, setAsking] = useState(false)
  const waiting = request.status === 'requested'
  const decided = request.status === 'accepted' || request.status === 'completed'
  const next = request.exchange_order
  return (
    <li className="plt-exchange" data-testid="plt-exchange-request">
      <div className="plt-exchange__head">
        <span className={`plt-badge plt-badge--exchange-${request.status}`}>{copy.exchangeStatus[request.status]}</span>
        <time className="plt-note" dateTime={request.requested_at}>
          {date(request.requested_at)}
        </time>
      </div>
      <ul className="plt-exchange__lines">
        {request.lines.map((line, i) => {
          const wanted = Object.values(line.wanted_options).filter(Boolean).join(locale === 'ar' ? '، ' : ', ')
          return (
            <li key={`${line.order_item_id}-${i}`}>
              <span>
                {wanted ? fill(copy.exchangeWanted, { wanted, n: line.quantity }) : fill(copy.exchangeSame, { n: line.quantity })}
              </span>
              <span className="plt-note">{copy.exchangeReason[line.reason]}</span>
            </li>
          )
        })}
      </ul>
      {request.note ? <p className="plt-exchange__note">{request.note}</p> : null}
      {waiting ? (
        <>
          <Difference difference={request.estimated_difference} currency={request.currency} estimate copy={copy} money={money} />
          <p className="plt-note">
            {copy.exchangeShippingMayApply} {fill(copy.exchangeAnswerBy, { date: date(request.expires_at) })}
          </p>
        </>
      ) : null}
      {decided ? <Difference difference={request.difference} currency={request.currency} estimate={false} copy={copy} money={money} /> : null}
      {next ? (
        <p>
          {next.tracking_token ? (
            <a href={localizedHref(locale, `/orders/track/${encodeURIComponent(next.tracking_token)}`)}>
              {fill(copy.exchangeOrder, { number: next.number })}
            </a>
          ) : (
            fill(copy.exchangeOrder, { number: next.number })
          )}
        </p>
      ) : null}
      {waiting && token && !readOnly ? (
        asking ? (
          <div className="plt-order__actions">
            <p>{copy.exchangeWithdrawSure}</p>
            <button type="button" className="plt-button plt-button--quiet" disabled={busy} onClick={() => onWithdraw(request.id)}>
              {copy.exchangeWithdrawYes}
            </button>
            <button type="button" className="plt-link" disabled={busy} onClick={() => setAsking(false)}>
              {copy.no}
            </button>
          </div>
        ) : (
          <button type="button" className="plt-button plt-button--quiet" disabled={busy} onClick={() => setAsking(true)}>
            {copy.exchangeWithdraw}
          </button>
        )
      ) : null}
    </li>
  )
}

export function ExchangeRequests({ order, token, readOnly, ctx, locale, copy, money, date, onOrder, onReload }: Props) {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const exchange = order.exchange_request
  if (!exchange || (exchange.state === 'not_applicable' && exchange.requests.length === 0)) return null
  // Newest first: the one that matters now is on top.
  const requests = [...exchange.requests].reverse()

  const withdraw = async (id: string) => {
    if (!token) return
    setBusy(true)
    setNote('')
    const result = await withdrawExchangeRequest(ctx, token, id)
    setBusy(false)
    if (result.ok) {
      onOrder(result.data.order)
      setNote(copy.exchangeWithdrawn)
      return
    }
    if (result.code === 'exchange_request_already_decided' || result.code === 'exchange_request_expired') {
      // The store answered first, or its time ran out: read the order again so the status is the real one.
      setNote(copy.exchangeChanged)
      onReload()
      return
    }
    setNote(copy.exchangeFailed)
  }

  const standing =
    exchange.state === 'open' && exchange.allowed_until
      ? fill(copy.exchangeOpenUntil, { date: date(exchange.allowed_until) })
      : exchange.state === 'not_delivered'
        ? copy.exchangeAfterDelivery
        : exchange.state === 'closed'
          ? copy.exchangeClosed
          : ''

  return (
    <section className="plt-order__card" aria-labelledby="plt-order-exchange">
      <h2 id="plt-order-exchange" className="plt-order__h2">
        {copy.exchangeTitle}
      </h2>
      {standing ? <p className="plt-note">{standing}</p> : null}
      {requests.length ? <ul className="plt-exchanges">{requests.map((r) => (
        <Request
          key={r.id}
          request={r}
          token={token}
          readOnly={readOnly}
          busy={busy}
          locale={locale}
          copy={copy}
          money={money}
          date={date}
          onWithdraw={(id) => void withdraw(id)}
        />
      ))}</ul> : null}
      <p role="status" aria-live="polite" className="plt-order__answer">
        {note}
      </p>
    </section>
  )
}
