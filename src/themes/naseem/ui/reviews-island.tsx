'use client'

import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { ReviewsListProps } from './reviews-list'

/*
 * Loads the reviews list only once the block is about to be seen (spec 2026-12-17 product reviews §4.2): its code is
 * not in the page's first load. Without IntersectionObserver it loads at once.
 */

const ReviewsList = lazy(() => import('./reviews-list').then((m) => ({ default: m.ReviewsList })))
const AHEAD = '600px'

export function ReviewsIsland(props: ReviewsListProps) {
  const spot = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)

  useEffect(() => {
    const el = spot.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      /* eslint-disable-next-line react-hooks/set-state-in-effect -- no way to wait for the block: load it now */
      setNear(true)
      return
    }
    const watch = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true)
          watch.disconnect()
        }
      },
      { rootMargin: AHEAD },
    )
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  return (
    <div ref={spot}>
      {near ? (
        <Suspense fallback={null}>
          <ReviewsList {...props} />
        </Suspense>
      ) : null}
    </div>
  )
}
