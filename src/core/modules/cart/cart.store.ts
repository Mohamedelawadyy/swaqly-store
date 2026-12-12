import type { CartLine } from '../../contract'

/*
 * The cart lives in the browser (docs/frontend §6: the API is stateless). Every theme and the platform's cart page
 * read and write it through here. Core does not touch the global window: callers pass it, with the host.
 */

/** Dispatched on the window after every change, for the cart count and anything else on the page. */
export const CART_EVENT = 'souqly:cart'
export const MAX_LINE_QUANTITY = 99

/** One cart per store: in production each store has its own domain, and on localhost the host keeps them apart too. */
export const cartKey = (host: string) => `souqly:cart:${host}`

const clamp = (n: number) => Math.min(MAX_LINE_QUANTITY, Math.max(1, Math.trunc(n)))

function isLine(value: unknown): value is CartLine {
  if (typeof value !== 'object' || value === null) return false
  const line = value as Record<string, unknown>
  const variant = line.variant_id
  return (
    typeof line.product_id === 'string' &&
    line.product_id !== '' &&
    typeof line.quantity === 'number' &&
    Number.isFinite(line.quantity) &&
    line.quantity >= 1 &&
    (variant === undefined || variant === null || typeof variant === 'string')
  )
}

/** The saved cart; anything unreadable (bad JSON, a line of the wrong shape) is left out, never thrown. */
export function readCart(target: Window, host: string): CartLine[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(target.localStorage.getItem(cartKey(host)) ?? '[]')
  } catch {
    return []
  }
  if (!Array.isArray(parsed)) return []
  return parsed.filter(isLine).map((l) => ({ product_id: l.product_id, variant_id: l.variant_id ?? null, quantity: clamp(l.quantity) }))
}

/** Adds a line, merging with the same product and variant; ok:false when the browser will not save (full, blocked). */
export function addToCart(target: Window, host: string, line: CartLine): { ok: true; lines: CartLine[] } | { ok: false } {
  const variant = line.variant_id ?? null
  const lines = readCart(target, host)
  const same = lines.find((l) => l.product_id === line.product_id && (l.variant_id ?? null) === variant)
  if (same) same.quantity = clamp(same.quantity + clamp(line.quantity))
  else lines.push({ product_id: line.product_id, variant_id: variant, quantity: clamp(line.quantity) })
  try {
    target.localStorage.setItem(cartKey(host), JSON.stringify(lines))
  } catch {
    return { ok: false }
  }
  target.dispatchEvent(new Event(CART_EVENT))
  return { ok: true, lines }
}

export const cartCount = (lines: CartLine[]) => lines.reduce((sum, l) => sum + l.quantity, 0)

/** Calls onChange after a change on this page or in another tab of the same store; returns the unsubscribe. */
export function subscribeCart(target: Window, host: string, onChange: (lines: CartLine[]) => void): () => void {
  const read = () => onChange(readCart(target, host))
  const onStorage = (event: Event) => {
    if ((event as StorageEvent).key === cartKey(host)) read()
  }
  target.addEventListener(CART_EVENT, read)
  target.addEventListener('storage', onStorage)
  return () => {
    target.removeEventListener(CART_EVENT, read)
    target.removeEventListener('storage', onStorage)
  }
}
