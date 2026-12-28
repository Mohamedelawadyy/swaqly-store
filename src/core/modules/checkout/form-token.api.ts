import type { CheckoutFormToken } from '../../contract/curated'
import type { RequestContext } from '../../shared/http/request-context'
import { isObject, storefrontCall, type CallResult } from './storefront-call'

/**
 * GET /storefront/checkout/form-token (backend reply 2026-12-25 §1.6, F-12): taken when a form opens (checkout, sign-up,
 * reset password) while the store's bot check is on; sent back as form_token with the order and the code request.
 */
const isToken = (value: unknown): value is CheckoutFormToken =>
  isObject(value) &&
  typeof value.form_token === 'string' &&
  typeof value.issued_at === 'string' &&
  typeof value.usable_from === 'string' &&
  typeof value.expires_at === 'string' &&
  typeof value.max_uses === 'number'

export function fetchFormToken(ctx: RequestContext): Promise<CallResult<CheckoutFormToken>> {
  return storefrontCall(ctx, 'GET', '/checkout/form-token', { accept: isToken })
}

/** What a protected request carries: the token while the check is on, and the hidden field always, empty. */
export type BotFields = { form_token?: string; website: '' }
