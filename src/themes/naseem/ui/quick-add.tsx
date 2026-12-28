'use client'

import { storageScope } from '@/core/shared/storage'
import { addToCart } from '@/core/modules/cart'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { cn } from './cn'

type Status = 'added' | 'full' | 'limit' | 'failed' | null

const noSubscribe = () => () => {}

/**
 * The card's «+»: one of the product into the browser's cart, for products with nothing to choose (canQuickAdd).
 * Not drawn on the server or while hydrating: without JavaScript it could do nothing.
 */
export function QuickAdd({
  productId,
  labels,
  placement = 'card',
}: {
  productId: string
  /** limit: the store's most per order, {n} the number (reply §1.6). */
  labels: { add: string; added: string; cantSave: string; full: string; limit?: string }
  /** card: over a product card's image (its covering link under it); inline: a plain button in a row (the menu). */
  placement?: 'card' | 'inline'
}) {
  const mounted = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  )
  const [status, setStatus] = useState<Status>(null)
  const [limit, setLimit] = useState(0)

  useEffect(() => {
    if (status !== 'added') return
    const timer = setTimeout(() => setStatus(null), 2000)
    return () => clearTimeout(timer)
  }, [status])

  if (!mounted) return null

  function add() {
    const saved = addToCart(window, storageScope(window), { product_id: productId, variant_id: null, quantity: 1 })
    if (saved.ok && saved.added === 0 && saved.limited) setLimit(saved.limit)
    setStatus(!saved.ok ? 'failed' : saved.added === 0 ? (saved.limited && labels.limit ? 'limit' : 'full') : 'added')
  }

  return (
    <>
      <button
        type="button"
        onClick={add}
        aria-label={labels.add}
        data-added={status === 'added' ? '' : undefined}
        className={cn(
          // Above the card's covering link (its ::after), so the press adds instead of opening the page.
          placement === 'card' && 'nsm:absolute nsm:bottom-3 nsm:end-3 nsm:z-10',
          'nsm:grid nsm:size-10 nsm:place-items-center nsm:rounded-[12px] nsm:shadow-soft nsm:transition nsm:duration-200 nsm:hover:brightness-95 nsm:motion-safe:active:scale-95',
          status === 'added' ? 'nsm:bg-primary nsm:text-on-primary' : 'nsm:bg-surface nsm:text-ink',
        )}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {status === 'added' ? <path d="M5 12.5l4.5 4.5L19 7.5" /> : <path d="M12 5v14M5 12h14" />}
        </svg>
      </button>
      <p aria-live="polite" className="nsm:sr-only">
        {status === 'added'
          ? labels.added
          : status === 'full'
            ? labels.full
            : status === 'limit'
              ? (labels.limit ?? labels.full).replace('{n}', String(limit))
            : status === 'failed'
              ? labels.cantSave
              : ''}
      </p>
    </>
  )
}
