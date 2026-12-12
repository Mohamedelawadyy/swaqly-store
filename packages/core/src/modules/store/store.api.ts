import { storefrontGet, type RequestContext } from '../../shared/http'
import type { PublicStore, StorefrontTheme } from './store.types'

/** The store's public profile: name, contact, payment methods, newsletter state. */
export const getStore = (ctx: RequestContext) => storefrontGet<PublicStore>(ctx, '/storefront/store').then((r) => r.data)

/** The published theme: key, version, settings, header and footer, brand, cache_tags. */
export const getTheme = (ctx: RequestContext) => storefrontGet<StorefrontTheme>(ctx, '/storefront/theme').then((r) => r.data)
