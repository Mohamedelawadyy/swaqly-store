import type { Bilingual, StorefrontProduct, StorefrontRender } from './curated'

/*
 * Sent by the live backend (checked 12 Dec 2026 on GET /storefront/render) but not yet in docs/frontend/types.ts or
 * the OpenAPI, so not in the generated curated.ts. Ask the backend to document them; then delete this file.
 */

/** Only 'none' has been seen. Any other value means "cannot be bought now", whatever its name. */
export type PurchaseBlock = 'none' | (string & {})

export interface StorefrontProductLive extends StorefrontProduct {
  brand: string | null
  description_format: 'text' | 'html'
  description_text: string | null
  purchasable: boolean
  purchase_block: PurchaseBlock
  /** Questions the shopper answers when buying. Shape undocumented: only "is it empty" is used. */
  input_fields: unknown[]
  seo: { title: Bilingual; description: Bilingual }
}

/**
 * The product a product page is about. curated.ts types it as { type: 'product' } & StorefrontProduct, whose own type
 * is the product kind ('physical'…), so that member is never; the live entity has type 'product' and no kind.
 */
export type ProductEntity = { type: 'product' } & Omit<StorefrontProductLive, 'type'>

/** A product page's entity, with the live fields; false for a backend without them (drawn as not found, not a crash). */
export function isProductEntity(entity: StorefrontRender['entity'] | ProductEntity | undefined): entity is ProductEntity {
  return (
    entity != null &&
    (entity as { type?: unknown }).type === 'product' &&
    typeof (entity as unknown as Partial<StorefrontProductLive>).purchasable === 'boolean' &&
    Array.isArray((entity as unknown as Partial<StorefrontProductLive>).input_fields)
  )
}
