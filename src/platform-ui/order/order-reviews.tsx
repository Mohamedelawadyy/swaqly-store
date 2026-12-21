'use client'

import { storageScope } from '@/core/shared/storage'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { OwnReview, ReviewableItem, StorefrontReviewsConfig } from '@/core/contract/curated'
import { myOrder } from '@/core/modules/account/account.api'
import { clearSession, readSession } from '@/core/modules/account/session.store'
import { reviewable, type ReviewIdentity } from '@/core/modules/reviews/reviews.api'
import { localizedHref, type Locale } from '@/core/shared/i18n'
import type { RequestContext } from '@/core/shared/http/request-context'
import { accountCopy } from '../account/copy'
import { ReviewForm } from '../account/review-form'
import { orderCopy } from './copy'

/*
 * «قيّم مشترياتك» on a delivered order (spec 2026-12-17 product reviews §5): this order's products with a rate button
 * or the review written, and the form in place. The reminder link (?review=1) brings the shopper here and opens it.
 * The order's token is asked first, so the rows are this order's whatever account the browser is signed in to. An
 * order whose owner has an account answers review_sign_in_required: then the saved session, but only if the order is
 * in that account (GET /me/orders/{number}); otherwise a link to rate from the account, never the account's rows.
 */

type Props = {
  ctx: RequestContext
  locale: Locale
  /** The order's tracking token. */
  token: string
  orderNumber: number
  orderProductIds: string[]
  settings: StorefrontReviewsConfig
  open: { review: boolean; product: string | null }
}

type Load =
  | { kind: 'loading' }
  | { kind: 'none' }
  | { kind: 'sign_in' }
  | { kind: 'elsewhere' }
  | { kind: 'ready'; who: ReviewIdentity; items: ReviewableItem[]; settings: StorefrontReviewsConfig }

const PER_PAGE = 50
const BADGE: Record<string, string> = {
  pending: 'pending',
  published: 'delivered',
  rejected: 'cancelled',
  hidden: 'returned',
}
const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''))

/** Every page of what this identity may review; the account's list narrowed to this order. */
async function fetchRows(ctx: RequestContext, who: ReviewIdentity, ids: string[]) {
  const items: ReviewableItem[] = []
  for (let page = 1; page < 40; page++) {
    const result = await reviewable(ctx, who, 'all', page, PER_PAGE)
    if (!result.ok) return result
    items.push(...result.data.items.filter((i) => who.kind === 'guest' || ids.includes(i.product.id)))
    if (page >= (result.meta?.last_page ?? page)) return { ok: true as const, items, settings: result.data.settings }
  }
  return { ok: true as const, items, settings: null }
}

export function OrderReviews({ ctx, locale, token, orderNumber, orderProductIds, settings, open }: Props) {
  const copy = orderCopy(locale)
  const acc = accountCopy(locale)
  const [load, setLoad] = useState<Load>({ kind: 'loading' })
  const [editing, setEditing] = useState<ReviewableItem | null>(null)
  const [thanks, setThanks] = useState(false)
  const box = useRef<HTMLElement>(null)
  const opened = useRef(false)
  const idsKey = orderProductIds.join(',')

  const start = useCallback(async () => {
    const ids = idsKey.split(',')
    let who: ReviewIdentity = { kind: 'guest', trackingToken: token }
    let result = await fetchRows(ctx, who, ids)
    if (!result.ok && result.code === 'review_sign_in_required') {
      const session = readSession(window, storageScope(window))
      if (!session) {
        setLoad({ kind: 'sign_in' })
        return
      }
      const mine = await myOrder(ctx, session.token, orderNumber)
      if (!mine.ok && mine.status === 401) {
        clearSession(window, storageScope(window))
        setLoad({ kind: 'sign_in' })
        return
      }
      if (!mine.ok) {
        setLoad({ kind: 'elsewhere' })
        return
      }
      who = { kind: 'account', token: session.token }
      result = await fetchRows(ctx, who, ids)
      if (!result.ok && result.status === 401) {
        clearSession(window, storageScope(window))
        setLoad({ kind: 'sign_in' })
        return
      }
    }
    if (!result.ok) {
      setLoad(result.code === 'review_sign_in_required' ? { kind: 'sign_in' } : { kind: 'none' })
      return
    }
    if (result.items.length === 0) {
      setLoad({ kind: 'none' })
      return
    }
    setLoad({ kind: 'ready', who, items: result.items, settings: result.settings ?? settings })
  }, [ctx, token, orderNumber, idsKey, settings])

  useEffect(() => {
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- the rows come from the API, asked from the browser */
    void start()
  }, [start])

  // The reminder link: once, after the rows are in, bring the section into view and open what it points at.
  useEffect(() => {
    if (load.kind === 'loading' || load.kind === 'none' || opened.current || !open.review) return
    opened.current = true
    box.current?.scrollIntoView?.({ block: 'start' })
    if (load.kind !== 'ready') return
    const waiting = load.items.filter((i) => !i.review)
    const named = open.product ? waiting.find((i) => i.product.id === open.product) : undefined
    /* eslint-disable react-hooks/set-state-in-effect -- the reminder link opens the form once the rows have arrived */
    if (named) setEditing(named)
    else if (waiting.length === 1) setEditing(waiting[0]!)
    else if (waiting.length === 0) setThanks(true)
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [load, open.review, open.product])

  if (load.kind === 'loading' || load.kind === 'none') return null

  const num = (n: number) => new Intl.NumberFormat(locale).format(n)
  const date = (iso: string) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(new Date(iso))
  const statusText = (s: OwnReview['status']) =>
    ({
      pending: acc.reviewPending,
      published: acc.reviewPublished,
      rejected: acc.reviewRejected,
      hidden: acc.reviewHidden,
    })[s] ?? s

  const done = (saved: OwnReview) => {
    if (load.kind !== 'ready') return
    setLoad({
      ...load,
      items: load.items.map((i) => (i.product.id === saved.product_id ? { ...i, review: saved } : i)),
    })
    setEditing(null)
    setThanks(false)
  }

  return (
    <section ref={box} className="plt-order__card plt-order__reviews" aria-labelledby="plt-order-rate">
      <h2 id="plt-order-rate" className="plt-order__h2">
        {copy.rateTitle}
      </h2>
      {load.kind === 'sign_in' ? (
        <p>
          {copy.signInToRate} <a href={localizedHref(locale, '/account/reviews')}>{acc.signIn}</a>
        </p>
      ) : load.kind === 'elsewhere' ? (
        <p>
          <a href={localizedHref(locale, '/account/reviews')}>{copy.rateInAccount}</a>
        </p>
      ) : editing ? (
        <>
          <ReviewForm
            ctx={ctx}
            identity={load.who}
            locale={locale}
            copy={acc}
            onExpired={() => {
              clearSession(window, storageScope(window))
              setEditing(null)
              setLoad({ kind: 'loading' })
              void start()
            }}
            target={{ kind: 'item', item: editing, settings: load.settings }}
            onDone={done}
            signInHref={localizedHref(locale, '/account/reviews')}
          />
          <button type="button" className="plt-link" onClick={() => setEditing(null)}>
            {copy.backToRows}
          </button>
        </>
      ) : (
        <>
          {load.settings.reward_points > 0 ? (
            <p className="plt-note">{fill(copy.earnPoints, { n: num(load.settings.reward_points) })}</p>
          ) : null}
          {thanks ? (
            <p role="status" className="plt-account__done">
              {copy.allReviewedThanks}
            </p>
          ) : null}
          <ul className="plt-account__rated">
            {load.items.map((item) => {
              const { product, options, review } = item
              const bought = Object.values(options).join(' · ')
              return (
                <li key={product.id} className="plt-account__rate">
                  <span className="plt-account__rate-media">
                    {product.image ? <img src={product.image} alt="" width={56} height={56} /> : null}
                  </span>
                  <div className="plt-account__rate-body">
                    <b>{product.name}</b>
                    {bought ? <span className="plt-note">{bought}</span> : null}
                    {review ? (
                      <>
                        <span
                          className="plt-account__stars"
                          role="img"
                          aria-label={fill(acc.stars, { n: num(review.rating) })}
                        >
                          {'★'.repeat(review.rating)}
                          <span className="plt-account__stars-off">{'★'.repeat(Math.max(0, 5 - review.rating))}</span>
                        </span>
                        <span className="plt-account__row">
                          <span className={`plt-badge plt-badge--${BADGE[review.status] ?? 'pending'}`}>
                            {statusText(review.status)}
                          </span>
                          {review.can_edit && review.editable_until ? (
                            <span className="plt-note">
                              {fill(acc.editUntil, { date: date(review.editable_until) })}
                            </span>
                          ) : null}
                        </span>
                      </>
                    ) : null}
                  </div>
                  {review ? (
                    review.can_edit ? (
                      <button type="button" className="plt-button plt-button--quiet" onClick={() => setEditing(item)}>
                        {acc.reviewEdit}
                      </button>
                    ) : null
                  ) : (
                    <button type="button" className="plt-button" onClick={() => setEditing(item)}>
                      {acc.rate}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}
