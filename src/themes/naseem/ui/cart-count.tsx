'use client'

import { storageScope } from '@/core/shared/storage'
import { cartCount, readCart, subscribeCart } from '@/core/modules/cart'
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'

/** The number of items in the browser's cart: 0 on the server and while hydrating, the browser's cart right after. */
function useCartCount(): number {
  return useSyncExternalStore(
    (onChange) => subscribeCart(window, storageScope(window), onChange),
    () => cartCount(readCart(window, storageScope(window))),
    () => 0,
  )
}

/**
 * Draws its children only while the cart holds something. A services store books from the product page, so its
 * header has no cart link, yet a product with no booking set up still goes in the cart: the link shows once it does.
 */
export function WhenCartFilled({ children }: { children: ReactNode }) {
  return useCartCount() > 0 ? children : null
}

/**
 * The number of items in the browser's cart, on the header's cart link. Its space is always kept (hidden at 0), so
 * it appearing after load moves nothing. labelWithCount is a template: {n} is the count.
 */
export function CartCount({ label, labelWithCount }: { label: string; labelWithCount: string }) {
  const count = useCartCount()
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    ref.current?.closest('a')?.setAttribute('aria-label', count > 0 ? labelWithCount.replace('{n}', String(count)) : label)
  }, [count, label, labelWithCount])

  return (
    <span
      ref={ref}
      data-nsm-cart-count=""
      aria-hidden="true"
      style={{ visibility: count > 0 ? 'visible' : 'hidden' }}
      className="nsm:absolute nsm:-end-1 nsm:-top-1 nsm:grid nsm:h-5 nsm:min-w-5 nsm:place-items-center nsm:rounded-full nsm:bg-accent nsm:px-1 nsm:text-[11px] nsm:font-bold nsm:text-on-accent"
    >
      {count > 99 ? '99+' : count}
    </span>
  )
}
