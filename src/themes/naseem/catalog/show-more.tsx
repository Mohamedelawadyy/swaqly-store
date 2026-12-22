'use client'

import type { Locale, StorefrontProduct } from '@/core'
import { useRef, useState, type ReactNode } from 'react'
import { ProductCard } from '../ui/product-card'
import { cn } from '../ui/cn'

export interface ShowMoreProps {
  browser: { apiUrl: string; store: string; deviceId: string | null }
  locale: Locale
  /** The cards' quick add; off in a services store. */
  quickAdd?: boolean
  /** The list's accessible name. */
  label: string
  /** GET /storefront/products' query for the next page (its page is replaced for each later one). */
  params: [string, string][]
  page: number
  lastPage: number
  total: number
  /** Products shown so far, counting earlier pages. */
  seen: number
  /** Ids already on the page: a product the catalogue shifted onto the next page is not drawn twice. */
  knownIds: string[]
  /** The next page as a plain link: what "show more" is before scripts run, and its href after. */
  moreHref: string
  /** seen: "{n}" and "{total}" are replaced. */
  labels: { seen: string; more: string; failed: string; retry: string }
  /** The server-drawn cards (<li>), kept as they are. */
  children: ReactNode
}

/**
 * The grid and "show more" (spec §8): the next page comes straight from the API in the browser, like the cart's
 * calls, and its cards are added under the ones already there. One request at a time; the address gets the new page,
 * so a reload or a shared link opens where the shopper got to.
 */
/** This address with another page (client only: after the first load). */
function pageHref(page: number): string {
  const url = new URL(window.location.href)
  url.searchParams.set('page', String(page))
  return url.search
}

export function ShowMore(props: ShowMoreProps) {
  const { browser, locale, label, params, lastPage, total, labels, children } = props
  const [page, setPage] = useState(props.page)
  const [seen, setSeen] = useState(props.seen)
  const [added, setAdded] = useState<StorefrontProduct[]>([])
  const [state, setState] = useState<'idle' | 'loading' | 'failed'>('idle')
  const busy = useRef(false)
  const known = useRef(new Set(props.knownIds))

  async function load() {
    if (busy.current) return
    busy.current = true
    setState('loading')
    const next = page + 1
    const query = new URLSearchParams(params.filter(([k]) => k !== 'page'))
    query.append('page', String(next))
    const headers: Record<string, string> = { Accept: 'application/json', 'Accept-Language': locale, 'X-Store': browser.store }
    if (browser.deviceId) headers['X-Device-Id'] = browser.deviceId
    try {
      const response = await fetch(`${browser.apiUrl.replace(/\/$/, '')}/storefront/products?${query}`, { headers })
      const body = (await response.json().catch(() => null)) as { data?: unknown } | null
      if (!response.ok || !Array.isArray(body?.data)) throw new Error('bad answer')
      const fresh = (body.data as StorefrontProduct[]).filter((p) => p && typeof p.id === 'string' && !known.current.has(p.id))
      for (const p of fresh) known.current.add(p.id)
      setAdded((list) => [...list, ...fresh])
      setSeen((n) => Math.min(total, n + (body.data as unknown[]).length))
      setPage(next)
      setState('idle')
      const url = new URL(window.location.href)
      url.searchParams.set('page', String(next))
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
    } catch {
      setState('failed')
    } finally {
      busy.current = false
    }
  }

  return (
    <>
      <ul aria-label={label} className="nsm:grid nsm:grid-cols-2 nsm:gap-x-4 nsm:gap-y-8 nsm:md:gap-5 nsm:lg:grid-cols-3">
        {children}
        {added.map((product) => (
          <li key={product.id}>
            <ProductCard product={product} locale={locale} quickAdd={props.quickAdd !== false} />
          </li>
        ))}
      </ul>
      <div className="nsm:mt-10 nsm:flex nsm:flex-col nsm:items-center nsm:gap-3" aria-live="polite">
        <p className="nsm:text-sm nsm:text-muted">{labels.seen.replace('{n}', String(seen)).replace('{total}', String(total))}</p>
        {state === 'failed' ? (
          <div role="alert" className="nsm:flex nsm:flex-col nsm:items-center nsm:gap-2 nsm:text-sm">
            <p>{labels.failed}</p>
            <button
              type="button"
              onClick={load}
              className="nsm:min-h-11 nsm:rounded-theme nsm:border nsm:border-line nsm:bg-surface nsm:px-5 nsm:font-semibold nsm:shadow-soft nsm:hover:border-primary"
            >
              {labels.retry}
            </button>
          </div>
        ) : page < lastPage ? (
          <a
            href={page === props.page ? props.moreHref : pageHref(page + 1)}
            aria-disabled={state === 'loading' || undefined}
            onClick={(e) => {
              e.preventDefault()
              void load()
            }}
            className={cn(
              'nsm:inline-flex nsm:min-h-12 nsm:cursor-pointer nsm:items-center nsm:justify-center nsm:rounded-theme nsm:border nsm:border-line nsm:bg-surface/80 nsm:px-7 nsm:font-bold nsm:shadow-soft nsm:transition nsm:hover:border-primary nsm:hover:text-primary',
              state === 'loading' && 'nsm:opacity-60',
            )}
          >
            {labels.more}
          </a>
        ) : null}
      </div>
    </>
  )
}
