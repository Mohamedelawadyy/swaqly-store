import type { ShippingRegions } from '../../contract/curated'
import type { RequestContext } from '../../shared/http/request-context'
import { isObject, storefrontCall, type CallResult } from './storefront-call'

/** GET /storefront/shipping/regions: in zones mode the shopper picks one and the fee comes from it. */

const isRegions = (value: unknown): value is ShippingRegions =>
  isObject(value) && typeof value.mode === 'string' && Array.isArray(value.regions)

export function fetchRegions(ctx: RequestContext): Promise<CallResult<ShippingRegions>> {
  return storefrontCall(ctx, 'GET', '/shipping/regions', { accept: isRegions })
}
