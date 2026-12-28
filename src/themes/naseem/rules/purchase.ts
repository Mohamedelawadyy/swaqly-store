import type { ProductEntity, StorefrontProduct, StorefrontProductLive } from '@/core'

export type PurchaseState = 'available' | 'sold_out' | 'blocked' | 'sold_out_today'

/**
 * A daily menu's portions for the store's today (backend reply 2026-12-25 §5.2): 0 = sold out today or the day is closed.
 * Separate from stock and from purchasable; an older answer without the field reads as not limited.
 */
export const soldOutToday = (product: Partial<Pick<StorefrontProduct, 'today_left'>>) => product.today_left === 0

/** Whether the product can go in the cart now, and if not, which reason to show (first match wins). */
export function purchaseState(product: ProductEntity): PurchaseState {
  if (!product.purchasable || product.purchase_block !== 'none') return 'blocked'
  if (!product.in_stock) return 'sold_out'
  if (soldOutToday(product)) return 'sold_out_today'
  return 'available'
}

/**
 * Whether a card can put the product in the cart in one press: nothing to choose, nothing to answer, buyable now.
 * A card without the live fields (an older backend) cannot: the product page decides there.
 */
export function canQuickAdd(product: StorefrontProduct): boolean {
  const live = product as StorefrontProduct & Partial<StorefrontProductLive>
  return (
    product.variants.length === 0 &&
    product.in_stock &&
    !soldOutToday(product) &&
    live.purchasable === true &&
    live.purchase_block === 'none' &&
    Array.isArray(live.input_fields) &&
    live.input_fields.length === 0
  )
}

/**
 * What a menu row offers (spec 2026-12-22), first match wins: not buyable now, sold out, one press, or the item's
 * page to choose its options or answer its questions.
 */
export function menuAction(product: StorefrontProduct): 'add' | 'choose' | 'sold_out' | 'sold_out_today' | 'unavailable' {
  const live = product as StorefrontProduct & Partial<StorefrontProductLive>
  if (live.purchasable === false || (live.purchase_block !== undefined && live.purchase_block !== 'none')) return 'unavailable'
  if (!product.in_stock) return 'sold_out'
  if (soldOutToday(product)) return 'sold_out_today'
  return canQuickAdd(product) ? 'add' : 'choose'
}

export interface OptionGroup {
  key: string
  values: { value: string; inStock: boolean }[]
}

/** The choices to draw, from the variants: keys and values in the order first seen; a value is in stock if any in-stock variant has it. */
export function optionGroups(variants: ProductEntity['variants']): OptionGroup[] {
  const groups = new Map<string, Map<string, boolean>>()
  for (const variant of variants) {
    for (const [key, value] of Object.entries(variant.options)) {
      const values = groups.get(key) ?? new Map<string, boolean>()
      values.set(value, (values.get(value) ?? false) || variant.in_stock)
      groups.set(key, values)
    }
  }
  return [...groups].map(([key, values]) => ({
    key,
    values: [...values].map(([value, inStock]) => ({ value, inStock })),
  }))
}

interface OptionVariant {
  options: Record<string, string>
  in_stock: boolean
}

/**
 * The variant the chosen options name: every one of its own options is chosen as it is, preferring the one with the
 * most options. A variant with fewer options (sizes only, next to size × colour ones) is still reachable, and no
 * near match is ever taken. inStockOnly leaves sold-out ones out (for adding); the price shows either.
 */
export function findVariant<V extends OptionVariant>(
  variants: V[],
  chosen: Record<string, string>,
  inStockOnly = true,
): V | null {
  let best: V | null = null
  for (const v of variants) {
    if (inStockOnly && !v.in_stock) continue
    const keys = Object.keys(v.options)
    if (keys.length === 0 || !keys.every((k) => chosen[k] === v.options[k])) continue
    if (!best || keys.length > Object.keys(best.options).length) best = v
  }
  return best
}
