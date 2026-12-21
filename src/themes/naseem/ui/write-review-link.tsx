'use client'

import { storageScope } from '@/core/shared/storage'
import { useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { readSession } from '@/core/modules/account/session.store'
import { readOrders } from '@/core/modules/checkout/checkout.store'
import { localizedHref, type Locale } from '@/core/shared/i18n'
import { go } from './navigate'

/*
 * "Write a review" (spec 2026-12-17 product reviews §4.3): a plain link to the account before scripts run; after,
 * a signed-in shopper goes to the account's form, and a guest to the order (placed from this browser) that holds the
 * product, where the form opens by itself. The review calls load only on the click.
 */

type Props = {
  browser: { apiUrl: string; store: string; deviceId: string | null }
  locale: Locale
  productId: string
  className: string
  children: ReactNode
  /** The theme's words, passed in so its whole copy is not part of the page's first load. */
  labels: { findingOrder: string; identityNeeded: string; signInToReview: string; signIn: string }
}
type Note = 'identity' | 'sign_in' | null

const PER_PAGE = 50

export function WriteReviewLink({ browser, locale, productId, className, children, labels: t }: Props) {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<Note>(null)
  const looking = useRef(false)
  const account = localizedHref(locale, '/account')

  /** The newest order from this browser that may review the product, or why none. */
  const findOrder = async (): Promise<string | Note> => {
    const { reviewable } = await import('@/core/modules/reviews/reviews.api')
    const ctx = { apiUrl: browser.apiUrl, store: browser.store, locale }
    for (const order of readOrders(window, storageScope(window))) {
      const who = { kind: 'guest', trackingToken: order.tracking_token } as const
      for (let page = 1; page < 20; page++) {
        const result = await reviewable(ctx, who, 'pending', page, PER_PAGE)
        if (!result.ok) {
          if (result.code === 'review_sign_in_required') return 'sign_in'
          break
        }
        if (result.data.items.some((i) => i.product.id === productId)) return order.tracking_token
        if (page >= (result.meta?.last_page ?? page)) break
      }
    }
    return 'identity'
  }

  const open = async (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    if (looking.current) return
    setNote(null)
    if (readSession(window, storageScope(window))) {
      go(localizedHref(locale, `/account/reviews/write/${encodeURIComponent(productId)}`))
      return
    }
    if (readOrders(window, storageScope(window)).length === 0) {
      setNote('identity')
      return
    }
    looking.current = true
    setBusy(true)
    const found = await findOrder().catch((): Note => 'identity')
    looking.current = false
    setBusy(false)
    if (found === 'identity' || found === 'sign_in' || found === null) {
      setNote(found ?? 'identity')
      return
    }
    go(`${localizedHref(locale, `/orders/track/${encodeURIComponent(found)}`)}?review=1&product=${encodeURIComponent(productId)}`)
  }

  return (
    <span className="nsm:inline-flex nsm:flex-col nsm:items-start nsm:gap-2">
      <a href={account} className={className} aria-busy={busy || undefined} onClick={(e) => void open(e)}>
        {busy ? t.findingOrder : children}
      </a>
      {note ? (
        <span role="status" className="nsm:text-sm nsm:text-muted">
          {note === 'sign_in' ? t.signInToReview : t.identityNeeded}{' '}
          <a href={account} className="nsm:font-bold nsm:text-primary nsm:underline">
            {t.signIn}
          </a>
        </span>
      ) : null}
    </span>
  )
}
