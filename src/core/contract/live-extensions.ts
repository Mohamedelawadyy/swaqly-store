import type { Quote, StorefrontProduct, StorefrontRender } from './curated'

/*
 * Once the live backend's fields that the docs lacked (checked 12–15 Dec 2026). The 25 December contract documents
 * them all, so the product and quote types below are the contract's own, kept under their old names; what is left
 * here is the guards and the checkout form reader.
 */

/** 'none' or 'sample_product' (a starter store's product: checkout refuses it). Anything but 'none' = cannot be bought. */
export type PurchaseBlock = StorefrontProduct['purchase_block']

export type StorefrontProductLive = StorefrontProduct

/**
 * The product a product page is about. curated.ts types it as { type: 'product' } & StorefrontProduct, whose own type
 * is the product kind ('physical'…), so that member is never; the live entity has type 'product' and no kind.
 */
export type ProductEntity = { type: 'product' } & Omit<StorefrontProductLive, 'type'>

/** A product page's entity, with the live fields; false for a backend without them (drawn as not found, not a crash). */
export function isProductEntity(
  entity: StorefrontRender['entity'] | ProductEntity | undefined,
): entity is ProductEntity {
  return (
    entity != null &&
    (entity as { type?: unknown }).type === 'product' &&
    typeof (entity as unknown as Partial<StorefrontProductLive>).purchasable === 'boolean' &&
    Array.isArray((entity as unknown as Partial<StorefrontProductLive>).input_fields)
  )
}

/** min_order_remaining / free_shipping_remaining: not_applicable · remaining · reached, measured after discounts. */
export type QuoteRemaining = Quote['min_order_remaining']

export type QuoteLive = Quote

/** A quote answer we can draw: the lines and the three amounts the summary needs. */
export function isQuoteLive(value: unknown): value is QuoteLive {
  if (typeof value !== 'object' || value === null) return false
  const q = value as Record<string, unknown>
  return (
    Array.isArray(q.items) &&
    typeof q.subtotal_amount === 'number' &&
    typeof q.total_amount === 'number' &&
    typeof q.shipping_amount === 'number'
  )
}

/**
 * store.checkout_form, sent by GET /storefront/store (15 Dec 2026) but not in curated.ts: what the checkout asks for.
 * Only the members the checkout reads are typed; label_text is in the request's language.
 */
export interface CheckoutFormLive {
  address_mode: 'structured' | (string & {})
  shipping_mode: 'flat' | 'zones' | (string & {})
  fields: {
    key: string
    kind: 'built_in' | 'custom'
    effective_visibility: 'required' | 'optional' | 'hidden'
    applies_to: 'always' | 'shipping'
    position: number
    label_text: string
  }[]
  address_parts: {
    key: 'city' | 'area' | 'street' | 'building' | 'notes'
    requirement: 'required' | 'optional' | 'hidden'
    label_text: string
  }[]
}

/** The store's checkout form, or null when the store sends none we can read (the checkout then asks the basics). */
export function readCheckoutForm(store: unknown): CheckoutFormLive | null {
  if (typeof store !== 'object' || store === null) return null
  const form = (store as { checkout_form?: unknown }).checkout_form
  if (typeof form !== 'object' || form === null) return null
  const f = form as Partial<CheckoutFormLive>
  return Array.isArray(f.fields) && Array.isArray(f.address_parts) ? (form as CheckoutFormLive) : null
}
