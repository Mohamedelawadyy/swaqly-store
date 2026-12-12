import { storefrontGet, type RequestContext } from '../../shared/http'
import type { Category } from './catalog.types'

/** The store's categories, as the backend orders them (inactive ones included: callers decide). */
export const getCategories = (ctx: RequestContext) => storefrontGet<Category[]>(ctx, '/storefront/categories').then((r) => r.data)
