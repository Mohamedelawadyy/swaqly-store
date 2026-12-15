import type { StorefrontFilter, StorefrontProduct } from '../../contract'
import type { CatalogQuery } from './catalog.query'

export type { Category, StorefrontFilter, StorefrontProduct } from '../../contract'

/** GET /storefront/products' meta. */
export interface PageMeta {
  current_page: number
  per_page: number
  total: number
  last_page: number
}

/** One catalogue page as the template draws it (spec §8): loaded by the app, drawn by the theme. */
export interface CatalogListing {
  /** After unknown keys and any key a 422 named were dropped. */
  query: CatalogQuery
  products: StorefrontProduct[]
  meta: PageMeta
  /** null: the filters call failed (the page is drawn without the filter form). */
  filters: StorefrontFilter[] | null
  /** Field keys removed from the URL's query: unknown to the store, or refused by the API. */
  dropped: string[]
  /** The products call failed: draw the retry state. */
  failed: boolean
}
