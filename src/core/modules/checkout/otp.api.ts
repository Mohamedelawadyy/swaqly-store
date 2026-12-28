import type { OtpSent, PhoneProof } from '../../contract/curated'
import type { RequestContext } from '../../shared/http/request-context'
import type { BotFields } from './form-token.api'
import { isObject, storefrontCall, type CallResult } from './storefront-call'

/** The phone code a guest order may ask for (422 phone_verification_required). */

const isSent = (value: unknown): value is OtpSent =>
  isObject(value) && typeof value.expires_in === 'number' && typeof value.resend_in === 'number'
const isProof = (value: unknown): value is PhoneProof =>
  isObject(value) && typeof value.verification_token === 'string' && typeof value.phone === 'string'

/** bot: the form's token while the store's bot check is on, and the hidden field empty on every store (reply §1.6). */
export function requestOtp(ctx: RequestContext, phone: string, bot: BotFields = { website: '' }): Promise<CallResult<OtpSent>> {
  return storefrontCall(ctx, 'POST', '/otp/request', { body: { phone, ...bot }, accept: isSent })
}

export function verifyOtp(ctx: RequestContext, phone: string, code: string): Promise<CallResult<PhoneProof>> {
  return storefrontCall(ctx, 'POST', '/otp/verify', { body: { phone, code }, accept: isProof })
}
