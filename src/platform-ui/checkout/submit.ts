import type { PublicOrder } from '@/core/contract/curated'
import type { CallResult } from '@/core/modules/checkout'
import { mapOrderErrors, type FieldId } from './form-model'

/** What the page does with the answer to POST /storefront/orders (spec 2026-12-15 §7, the error table). */

export type MessageId =
  | 'closedLimit'
  | 'holiday'
  | 'windingDown'
  | 'notAccepted'
  | 'tooMany'
  | 'network'
  | 'generic'
  | 'regionInvalid'
  | 'regionNotServed'
  | 'codNotInZone'

export type SubmitStep =
  | { kind: 'done'; order: PublicOrder }
  | { kind: 'fields'; byField: Partial<Record<FieldId, string>>; general: string[] }
  | { kind: 'verify'; phone: string }
  | { kind: 'reprice'; message: string }
  | { kind: 'coupon'; message: string }
  | { kind: 'new_key' }
  | { kind: 'proof_expired' }
  | { kind: 'stop'; message: MessageId; serverMessage?: string }
  | { kind: 'retry' }

const STOPS: Record<string, MessageId> = {
  order_limit_reached: 'closedLimit',
  store_on_holiday: 'holiday',
  store_winding_down: 'windingDown',
  order_not_accepted: 'notAccepted',
  rejected: 'notAccepted',
  order_rejected: 'notAccepted',
  shipping_region_invalid: 'regionInvalid',
  shipping_region_not_served: 'regionNotServed',
  payment_method_unavailable_in_zone: 'codNotInZone',
}

function namedPhone(errors: unknown): string | null {
  if (typeof errors !== 'object' || errors === null) return null
  const phone = (errors as { phone?: unknown }).phone
  const first = Array.isArray(phone) ? phone[0] : phone
  return typeof first === 'string' && first.trim() ? first : null
}

/** typedPhone: the number in the form, for the code screen when the server names none. */
export function nextStep(result: CallResult<PublicOrder>, typedPhone: string): SubmitStep {
  if (result.ok) return { kind: 'done', order: result.data }
  const { status, code, message, errors } = result
  // Nothing came back, the server failed, or a success we could not read: the order may be saved. Same key again.
  if (status === 0 || status >= 500 || code === 'bad_answer') return { kind: 'retry' }
  if (status === 429) return { kind: 'stop', message: 'tooMany' }
  // 402 never tells the shopper about the merchant's plan: it reads as "not taking orders now".
  if (status === 402) return { kind: 'stop', message: 'closedLimit' }
  if (code === 'idempotency_key_reused') return { kind: 'new_key' }
  if (code === 'phone_verification_required') return { kind: 'verify', phone: namedPhone(errors) ?? typedPhone }
  if (code === 'verification_expired') return { kind: 'proof_expired' }
  if (code === 'validation_failed') return { kind: 'fields', ...mapOrderErrors(errors) }
  if (code === 'out_of_stock' || code === 'product_unavailable') return { kind: 'reprice', message }
  if (code.startsWith('coupon_')) return { kind: 'coupon', message }
  const stop = STOPS[code]
  if (stop) return { kind: 'stop', message: stop }
  return message ? { kind: 'stop', message: 'generic', serverMessage: message } : { kind: 'stop', message: 'generic' }
}
