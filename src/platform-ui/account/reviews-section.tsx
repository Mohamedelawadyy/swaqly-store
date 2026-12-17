'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReviewableItem, ReviewStatus, StorefrontReviewsConfig } from '@/core/contract/curated'
import { deleteReview, reviewable } from '@/core/modules/reviews/reviews.api'
import type { AccountCopy } from './copy'
import type { SectionProps } from './section-props'
import { reviewHref } from './sections'

/*
 * «تقييماتي» (spec 2026-12-17 §9): what is waiting for a review and what was written, twenty at a time, from
 * reviews/reviewable (me/reviews has no product). Deleting asks first, in place, like the address book.
 */

type Tab = 'pending' | 'reviewed'
type List = { items: ReviewableItem[]; page: number; lastPage: number; total: number; more: 'idle' | 'busy' | 'failed' }
type Load = { kind: 'loading' } | { kind: 'failed' } | { kind: 'ready'; settings: StorefrontReviewsConfig; lists: Record<Tab, List> }

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''))

const STATUS: Record<ReviewStatus, keyof AccountCopy> = {
  pending: 'reviewPending',
  published: 'reviewPublished',
  rejected: 'reviewRejected',
  hidden: 'reviewHidden',
}
const BADGE: Record<ReviewStatus, string> = { published: 'delivered', pending: 'pending', rejected: 'cancelled', hidden: 'returned' }

/** The first words of the text when there is no title. */
const gist = (text: string | null) => {
  const flat = (text ?? '').replace(/\s+/g, ' ').trim()
  return flat.length > 80 ? `${flat.slice(0, 80).trimEnd()}…` : flat
}

export function ReviewsSection({ ctx, token, locale, copy, onExpired }: SectionProps) {
  const [load, setLoad] = useState<Load>({ kind: 'loading' })
  const [tab, setTab] = useState<Tab>('pending')
  const [removing, setRemoving] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [alert, setAlert] = useState<string | null>(null)
  const inFlight = useRef(false)

  const num = (n: number) => new Intl.NumberFormat(locale).format(n)
  const date = (iso: string) => {
    const d = new Date(iso)
    return Number.isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(d)
  }

  /** Page one of both tabs (both counts show). null: the session ended. */
  const readAll = useCallback(async (): Promise<Load | null> => {
    const [pending, reviewed] = await Promise.all([reviewable(ctx, { kind: 'account', token }, 'pending', 1), reviewable(ctx, { kind: 'account', token }, 'reviewed', 1)])
    if ((!pending.ok && pending.status === 401) || (!reviewed.ok && reviewed.status === 401)) {
      onExpired()
      return null
    }
    if (!pending.ok || !reviewed.ok) return { kind: 'failed' }
    const list = (r: typeof pending & { ok: true }): List => ({
      items: r.data.items,
      page: 1,
      lastPage: r.meta?.last_page ?? 1,
      total: r.meta?.total ?? r.data.items.length,
      more: 'idle',
    })
    return { kind: 'ready', settings: pending.data.settings, lists: { pending: list(pending), reviewed: list(reviewed) } }
  }, [ctx, token, onExpired])

  useEffect(() => {
    let live = true
    void readAll().then((next) => {
      if (live && next) setLoad(next)
    })
    return () => {
      live = false
    }
  }, [readAll])

  const setList = (which: Tab, change: (list: List) => List) =>
    setLoad((before) => (before.kind === 'ready' ? { ...before, lists: { ...before.lists, [which]: change(before.lists[which]) } } : before))

  const showMore = async (which: Tab, list: List) => {
    if (list.more === 'busy') return
    setList(which, (l) => ({ ...l, more: 'busy' }))
    const result = await reviewable(ctx, { kind: 'account', token }, which, list.page + 1)
    if (!result.ok && result.status === 401) return onExpired()
    if (!result.ok) return setList(which, (l) => ({ ...l, more: 'failed' }))
    setList(which, (l) => ({
      ...l,
      items: [...l.items, ...result.data.items.filter((i) => !l.items.some((o) => o.product.id === i.product.id))],
      page: list.page + 1,
      lastPage: result.meta?.last_page ?? l.lastPage,
      total: result.meta?.total ?? l.total,
      more: 'idle',
    }))
  }

  const remove = async (id: string) => {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setAlert(null)
    const result = await deleteReview(ctx, { kind: 'account', token }, id)
    if (!result.ok && result.status === 401) return onExpired()
    if (!result.ok) {
      inFlight.current = false
      setBusy(false)
      return setAlert(result.status === 429 ? copy.tooMany : copy.failed)
    }
    const next = await readAll()
    inFlight.current = false
    setBusy(false)
    setRemoving(null)
    if (next) setLoad(next)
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
      </div>
    )
  }
  if (!load.settings.enabled) {
    return (
      <div className="plt-account__card">
        <p className="plt-note">{copy.reviewsOff}</p>
      </div>
    )
  }

  const list = load.lists[tab]

  return (
    <section className="plt-account__card plt-account__reviews" aria-label={copy.reviews}>
      <div role="tablist" className="plt-account__tabs">
        {(['pending', 'reviewed'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className="plt-account__tab"
            onClick={() => {
              setTab(t)
              setRemoving(null)
            }}
          >
            {fill(t === 'pending' ? copy.toReviewTab : copy.reviewedTab, { total: num(load.lists[t].total) })}
          </button>
        ))}
      </div>
      {alert ? (
        <p role="alert" className="plt-alert">
          {alert}
        </p>
      ) : null}
      {list.items.length === 0 ? (
        <p className="plt-note">{tab === 'pending' ? copy.allReviewed : copy.noReviews}</p>
      ) : (
        <ul className="plt-account__rated" aria-label={copy.reviews}>
          {list.items.map(({ product, options, review }) => {
            const bought = Object.entries(options)
              .map(([k, v]) => `${k}: ${v}`)
              .join(' · ')
            return (
              <li key={product.id} className="plt-account__rate">
                <span className="plt-account__rate-media">{product.image ? <img src={product.image} alt="" width={56} height={56} /> : null}</span>
                <div className="plt-account__rate-body">
                  <b>{product.name}</b>
                  {bought ? <span className="plt-note">{bought}</span> : null}
                  {review ? (
                    <>
                      <span className="plt-account__stars" role="img" aria-label={fill(copy.stars, { n: num(review.rating) })}>
                        {'★'.repeat(review.rating)}
                        <span className="plt-account__stars-off">{'★'.repeat(Math.max(0, 5 - review.rating))}</span>
                      </span>
                      {review.title || review.body ? <span>{review.title || gist(review.body)}</span> : null}
                      <span className="plt-account__row">
                        <span className={`plt-badge plt-badge--${BADGE[review.status] ?? 'pending'}`}>
                          {STATUS[review.status] ? (copy[STATUS[review.status]] as string) : review.status}
                        </span>
                        {review.points_awarded > 0 ? <span className="plt-note">{fill(copy.reviewPoints, { n: num(review.points_awarded) })}</span> : null}
                      </span>
                      {review.can_edit ? (
                        review.editable_until ? (
                          <span className="plt-note">{fill(copy.editUntil, { date: date(review.editable_until) })}</span>
                        ) : null
                      ) : (
                        <span className="plt-note">{copy.editOver}</span>
                      )}
                      {removing === review.id ? (
                        <div className="plt-account__confirm">
                          <p>
                            <b>{copy.reviewDeleteConfirm}</b>
                          </p>
                          {review.points_awarded > 0 ? <p className="plt-note">{fill(copy.reviewDeletePoints, { n: num(review.points_awarded) })}</p> : null}
                          <div className="plt-account__actions">
                            <button type="button" className="plt-button plt-button--danger" disabled={busy} onClick={() => void remove(review.id)}>
                              {copy.reviewDeleteYes}
                            </button>
                            <button type="button" className="plt-link" onClick={() => setRemoving(null)}>
                              {copy.cancel}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="plt-account__actions">
                          {review.can_edit ? (
                            <a className="plt-link" href={reviewHref(locale, { kind: 'edit', reviewId: review.id })}>
                              {copy.reviewEdit}
                            </a>
                          ) : null}
                          <button type="button" className="plt-link" onClick={() => setRemoving(review.id)}>
                            {copy.reviewDelete}
                          </button>
                        </div>
                      )}
                    </>
                  ) : null}
                </div>
                {review ? null : (
                  <a className="plt-button plt-button--quiet" href={reviewHref(locale, { kind: 'write', productId: product.id })}>
                    {copy.rate}
                  </a>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {list.page < list.lastPage ? (
        <div className="plt-account__more">
          {list.more === 'failed' ? (
            <p role="alert" className="plt-alert">
              {copy.failed}
            </p>
          ) : null}
          <button type="button" className="plt-button plt-button--quiet" disabled={list.more === 'busy'} onClick={() => void showMore(tab, list)}>
            {list.more === 'failed' ? copy.retry : copy.more}
          </button>
        </div>
      ) : null}
    </section>
  )
}
