import { storefrontGet, type RequestContext } from '../../shared/http'
import type { StorefrontRender } from './pages.types'

/** One storefront path in one call: its template, document and data. A 404 answer is still a page (not_found). */
export const renderPath = (ctx: RequestContext, path: string) =>
  storefrontGet<StorefrontRender>(ctx, '/storefront/render', { path }, { allowStatus: [404] }).then((r) => r.data)
