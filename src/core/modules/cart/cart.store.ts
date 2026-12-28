import type { CartLine } from '../../contract'

/*
 * The cart lives in the browser (docs/frontend §6: the API is stateless). Every theme and the platform's cart page
 * read and write it through here. Core does not touch the global window: callers pass it, with the host.
 */

/** Dispatched on the window after every change, for the cart count and anything else on the page. */
export const CART_EVENT = 'souqly:cart'
export const MAX_LINE_QUANTITY = 99
/**
 * The store's most pieces of one product or option in a cart (order_protection.max_quantity_per_item, reply §1.6), put in
 * the page by the store's layout: read when the cart is written, so every «add» on the page keeps to it. Absent or 0 = none.
 */
export const CART_LIMIT_META = 'souqly-cart-limit'
export function cartLimit(target: Window): number {
  const raw = target.document?.querySelector(`meta[name="${CART_LIMIT_META}"]`)?.getAttribute('content')
  const n = Number(raw)
  return Number.isInteger(n) && n > 0 ? n : 0
}

/** One cart per store: in production each store has its own domain, and on localhost the host keeps them apart too. */
export const cartKey = (host: string) => `souqly:cart:${host}`

const clamp = (n: number) => Math.min(MAX_LINE_QUANTITY, Math.max(1, Math.trunc(n)))

/** The shopper's answers to the product's questions (CartLine.inputs): text, a whole number, or a choice's value. */
export type LineInputs = Record<string, string | number>

/** Answers worth keeping: string or finite-number values; none at all reads as no answers. */
export function cleanInputs(value: unknown): LineInputs | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const kept: LineInputs = {}
  for (const [key, v] of Object.entries(value)) {
    if (typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v))) kept[key] = v
  }
  return Object.keys(kept).length > 0 ? kept : null
}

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
  return parsed
    .filter(isLine)
    .map((l) => {
      const inputs = cleanInputs(l.inputs)
      return { product_id: l.product_id, variant_id: l.variant_id ?? null, quantity: clamp(l.quantity), ...(inputs ? { inputs } : {}) }
    })
}

type WriteResult = { ok: true; lines: CartLine[] } | { ok: false }

/** Saves the whole cart and tells the page; ok:false when the browser will not save (full, blocked). */
function write(target: Window, host: string, lines: CartLine[]): WriteResult {
  try {
    target.localStorage.setItem(cartKey(host), JSON.stringify(lines))
  } catch {
    return { ok: false }
  }
  target.dispatchEvent(new Event(CART_EVENT))
  return { ok: true, lines }
}

/**
 * The most one line may hold: MAX_LINE_QUANTITY, and under the store's limit per product or option (backend reply
 * 2026-12-25 §1.6, order_protection.max_quantity_per_item, 0 = none) what the item's other lines leave.
 */
export function lineRoom(lines: CartLine[], key: LineKey, limit: number): number {
  if (!(limit > 0)) return MAX_LINE_QUANTITY
  const own = lineKey(key)
  const item = itemKey(key)
  const others = lines.reduce((sum, l) => (itemKey(l) === item && lineKey(l) !== own ? sum + l.quantity : sum), 0)
  return Math.max(0, Math.min(MAX_LINE_QUANTITY, limit - others))
}

/**
 * Adds a line, merging with the same product, variant and answers; ok:false when the browser will not save (full,
 * blocked). limit: the store's most pieces of one product or option in a cart (0 = none). limited: the store's limit
 * cut what was asked for.
 */
export function addToCart(
  target: Window,
  host: string,
  line: CartLine,
  limit = cartLimit(target),
): { ok: true; lines: CartLine[]; added: number; limited: boolean; limit: number } | { ok: false } {
  const variant = line.variant_id ?? null
  const inputs = cleanInputs(line.inputs)
  const lines = readCart(target, host)
  // The same product with different answers is another line (backend reply 2026-12-25 §1.1).
  const key = { product_id: line.product_id, variant_id: variant, inputs }
  const same = lines.find((l) => lineKey(l) === lineKey(key))
  const room = lineRoom(lines, key, limit)
  const before = same?.quantity ?? 0
  const wanted = clamp(before + clamp(line.quantity))
  const after = Math.min(wanted, room)
  const added = Math.max(0, after - before) // 0 when the line was already full
  const limited = limit > 0 && wanted > room
  if (added === 0) return { ok: true, lines, added, limited, limit }
  if (same) same.quantity = after
  else lines.push({ product_id: line.product_id, variant_id: variant, quantity: after, ...(inputs ? { inputs } : {}) })
  const saved = write(target, host, lines)
  return saved.ok ? { ...saved, added, limited, limit } : saved
}

/** A cart line's identity: the product, its variant (null when the product has none) and the shopper's answers. */
export type LineKey = { product_id: string; variant_id: string | null; inputs?: LineInputs | null }

/** A quote or order line gives its answers as a list; a cart line as { key: value }. */
type KeyedLine = {
  product_id: string
  variant_id?: string | null
  inputs?: LineInputs | null | ReadonlyArray<{ key: string; value: string | number }>
}

export function lineKey<T extends KeyedLine>(line: T): string {
  const base = `${line.product_id}:${line.variant_id ?? ''}`
  const raw = line.inputs
  const pairs: [string, string | number][] = Array.isArray(raw)
    ? raw.map((i: { key: string; value: string | number }) => [i.key, i.value])
    : raw
      ? Object.entries(raw as LineInputs)
      : []
  if (pairs.length === 0) return base
  pairs.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  return `${base}:${JSON.stringify(pairs)}`
}

/** The cart line's product and variant, answers aside: stock and refusals are per product and variant. */
export const itemKey = (line: KeyedLine) => `${line.product_id}:${line.variant_id ?? ''}`

/** The identity of a cart line, to pass to setLineQuantity or removeLines. */
export const keyOfLine = (line: CartLine): LineKey => ({ product_id: line.product_id, variant_id: line.variant_id ?? null, inputs: line.inputs ?? null })

/**
 * Sets one line's quantity (1…99, and within the store's limit per product or option: 0 = none); a line that is not
 * there, or a quantity that is not a number, changes nothing.
 */
export function setLineQuantity(target: Window, host: string, key: LineKey, quantity: number, limit = cartLimit(target)): WriteResult {
  const lines = readCart(target, host)
  const line = lines.find((l) => lineKey(l) === lineKey(key))
  if (!line || !Number.isFinite(quantity)) return { ok: true, lines }
  line.quantity = Math.max(1, Math.min(clamp(quantity), lineRoom(lines, key, limit)))
  return write(target, host, lines)
}

/** Removes the given lines in one write. */
export function removeLines(target: Window, host: string, keys: LineKey[]): WriteResult {
  const gone = new Set(keys.map(lineKey))
  return write(
    target,
    host,
    readCart(target, host).filter((l) => !gone.has(lineKey(l))),
  )
}

/** The coupon the shopper applied and the server accepted, kept for checkout. */
export const couponKey = (host: string) => `souqly:coupon:${host}`

export function readCoupon(target: Window, host: string): string | null {
  try {
    const code = target.localStorage.getItem(couponKey(host))?.trim()
    return code ? code : null
  } catch {
    return null // storage switched off: no coupon, like no cart
  }
}

export function saveCoupon(target: Window, host: string, code: string): boolean {
  try {
    target.localStorage.setItem(couponKey(host), code.trim())
  } catch {
    return false
  }
  target.dispatchEvent(new Event(CART_EVENT))
  return true
}

/** False when storage refused, so the caller can say it couldn't save. */
export function clearCoupon(target: Window, host: string): boolean {
  try {
    target.localStorage.removeItem(couponKey(host))
  } catch {
    return false
  }
  target.dispatchEvent(new Event(CART_EVENT))
  return true
}

export const cartCount = (lines: CartLine[]) => lines.reduce((sum, l) => sum + l.quantity, 0)

/** Calls onChange after a change on this page or in another tab of the same store; returns the unsubscribe. */
export function subscribeCart(target: Window, host: string, onChange: (lines: CartLine[]) => void): () => void {
  const read = () => onChange(readCart(target, host))
  const onStorage = (event: Event) => {
    // key null: another tab cleared the whole storage, the cart with it.
    const key = (event as StorageEvent).key
    if (key === null || key === cartKey(host)) read()
  }
  target.addEventListener(CART_EVENT, read)
  target.addEventListener('storage', onStorage)
  return () => {
    target.removeEventListener(CART_EVENT, read)
    target.removeEventListener('storage', onStorage)
  }
}
