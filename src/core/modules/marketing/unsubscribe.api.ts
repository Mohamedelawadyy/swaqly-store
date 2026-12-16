import type { UnsubscribeState } from '../../contract/curated'
import type { RequestContext } from '../../shared/http/request-context'
import { isObject, storefrontCall, type CallResult } from '../checkout'

/*
 * The unsubscribe link (spec 2026-12-16 §5), from the browser: the limit is per device. GET only reads; POST stops
 * marketing. A wrong link is 404 unsubscribe_link_invalid.
 */

const isState = (value: unknown): value is UnsubscribeState => isObject(value) && typeof value.marketing_consent === 'boolean'
const path = (token: string) => `/unsubscribe/${encodeURIComponent(token)}`

export function unsubscribeState(ctx: RequestContext, token: string, signal?: AbortSignal): Promise<CallResult<UnsubscribeState>> {
  return storefrontCall(ctx, 'GET', path(token), { signal, accept: isState })
}

export function stopMarketing(ctx: RequestContext, token: string): Promise<CallResult<UnsubscribeState>> {
  return storefrontCall(ctx, 'POST', path(token), { body: {}, accept: isState })
}
