'use client'

import { storageScope } from '@/core/shared/storage'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { PublicOrder } from '@/core/contract/curated'
import { myOrders, reorder } from '@/core/modules/account/account.api'
import { addToCart } from '@/core/modules/cart'
import { localizedHref } from '@/core/shared/i18n'
import { formatMoney } from '@/core/shared/money'
import type { SectionProps } from './section-props'

/*
 * My orders (spec 2026-12-16 §7): the account's proven orders, newest first, ten at a time. Details open the order
 * page; «order again» puts what is still sold in the cart and names the rest.
 */

type Load = { kind: 'loading' } | { kind: 'failed' } | { kind: 'ready'; orders: PublicOrder[]; page: number; lastPage: number }
type Again = { kind: 'done'; added: number; of: number; missing: string[] } | { kind: 'error'; text: string }

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''))

export function OrdersSection({ ctx, token, locale, copy, onExpired }: SectionProps) {
  const [load, setLoad] = useState<Load>({ kind: 'loading' })
  const [more, setMore] = useState<'idle' | 'busy' | 'failed'>('idle')
  const [again, setAgain] = useState<Record<number, Again>>({})
  const [busyOrder, setBusyOrder] = useState<number | null>(null)
  const ordering = useRef(false)
  const loadingMore = useRef(false)

  const firstPage = useCallback(
    () =>
      myOrders(ctx, token, 1).then((result): Load | null => {
        if (result.ok) return { kind: 'ready', orders: result.data, page: 1, lastPage: result.meta?.last_page ?? 1 }
        if (result.status === 401) {
          onExpired()
          return null
        }
        return { kind: 'failed' }
      }),
    [ctx, token, onExpired],
  )

  useEffect(() => {
    let live = true
    void firstPage().then((next) => {
      if (live && next) setLoad(next)
    })
    return () => {
      live = false
    }
  }, [firstPage])

  const retry = () => {
    setLoad({ kind: 'loading' })
    void firstPage().then((next) => next && setLoad(next))
  }

  const showMore = async () => {
    if (load.kind !== 'ready' || loadingMore.current) return
    loadingMore.current = true
    setMore('busy')
    const result = await myOrders(ctx, token, load.page + 1)
    loadingMore.current = false
    if (!result.ok) {
      if (result.status === 401) return onExpired()
      return setMore('failed')
    }
    setMore('idle')
    setLoad((before) => {
      if (before.kind !== 'ready') return before
      const known = new Set(before.orders.map((o) => o.number))
      const added = result.data.filter((o) => !known.has(o.number))
      return { kind: 'ready', orders: [...before.orders, ...added], page: before.page + 1, lastPage: result.meta?.last_page ?? before.lastPage }
    })
  }

  const orderAgain = async (order: PublicOrder) => {
    if (ordering.current) return
    ordering.current = true
    setBusyOrder(order.number)
    const result = await reorder(ctx, token, order.number)
    ordering.current = false
    setBusyOrder(null)
    if (!result.ok) {
      if (result.status === 401) return onExpired()
      const text = result.code === 'store_winding_down' ? copy.notTaking : result.status === 429 ? copy.tooMany : copy.failed
      return setAgain((a) => ({ ...a, [order.number]: { kind: 'error', text } }))
    }
    let added = 0
    for (const line of result.data.items) if (addToCart(window, storageScope(window), line).ok) added += 1
    const of = result.data.items.length + result.data.unavailable.length
    setAgain((a) => ({ ...a, [order.number]: { kind: 'done', added, of, missing: result.data.unavailable.map((u) => u.name) } }))
  }

  if (load.kind === 'loading') {
    return (
      <p className="plt-note" role="status">
        {copy.loading}
      </p>
    )
  }
  if (load.kind === 'failed') {
    return (
      <div className="plt-account__card">
        <p role="alert" className="plt-alert">
          {copy.failed}
        </p>
        <div className="plt-account__actions">
          <button type="button" className="plt-button" onClick={retry}>
            {copy.retry}
          </button>
        </div>
      </div>
    )
  }
  if (load.orders.length === 0) {
    return (
      <div className="plt-account__card">
        <p className="plt-unsub__done">{copy.ordersEmpty}</p>
        <p className="plt-note">{copy.ordersEmptyHint}</p>
        <div className="plt-account__actions">
          <a className="plt-button plt-button--quiet" href={localizedHref(locale, '/orders')}>
            {copy.findOrder}
          </a>
        </div>
      </div>
    )
  }

  const date = (iso: string) => {
    const d = new Date(iso)
    return Number.isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(d)
  }

  return (
    <>
      <ul className="plt-account__list" aria-label={copy.orders}>
        {load.orders.map((order) => {
          const pieces = order.items.reduce((n, item) => n + item.quantity, 0)
          const note = again[order.number]
          const paid = order.due_amount <= 0
          return (
            <li key={order.number} className="plt-account__card">
              <div className="plt-account__row">
                <b>{fill(copy.orderNumber, { number: order.number })}</b>
                <span className={`plt-badge plt-badge--${order.status}`}>{copy.status[order.status]}</span>
              </div>
              <p className="plt-note">
                <time dateTime={order.placed_at}>{date(order.placed_at)}</time> · {fill(copy.items, { n: pieces })} ·{' '}
                <span>{paid ? copy.paidInFull : fill(copy.due, { amount: formatMoney(order.due_amount, order.currency, locale) })}</span>
              </p>
              <div className="plt-account__actions">
                {order.tracking_token ? (
                  <a className="plt-button plt-button--quiet" href={localizedHref(locale, `/orders/track/${encodeURIComponent(order.tracking_token)}`)}>
                    {copy.details}
                  </a>
                ) : null}
                <button type="button" className="plt-link" disabled={busyOrder === order.number} onClick={() => void orderAgain(order)}>
                  {copy.orderAgain}
                </button>
              </div>
              {note?.kind === 'done' ? (
                <div role="status" className="plt-note">
                  <p>
                    {note.added === 0 ? copy.noneAvailable : note.added === note.of ? copy.addedAll : fill(copy.addedSome, { n: note.added, m: note.of })}
                    {note.missing.length > 0 ? ` ${fill(copy.unavailable, { names: note.missing.join('، ') })}` : null}
                  </p>
                  {note.added > 0 ? <a href={localizedHref(locale, '/cart')}>{copy.goToCart}</a> : null}
                </div>
              ) : note?.kind === 'error' ? (
                <p role="alert" className="plt-alert">
                  {note.text}
                </p>
              ) : null}
            </li>
          )
        })}
      </ul>
      {load.page < load.lastPage ? (
        <div className="plt-account__more">
          {more === 'failed' ? (
            <p role="alert" className="plt-alert">
              {copy.failed}
            </p>
          ) : null}
          <button type="button" className="plt-button plt-button--quiet" disabled={more === 'busy'} onClick={() => void showMore()}>
            {more === 'failed' ? copy.retry : copy.more}
          </button>
        </div>
      ) : null}
    </>
  )
}
