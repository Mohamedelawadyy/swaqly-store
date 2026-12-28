import type { PublicOrder } from '@/core/contract/curated'
import type { CallResult } from '@/core/modules/checkout'
import { SLOT_REFUSALS } from '@/core/modules/checkout/slots.api'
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
  /** A booking's or rental's refusals (business-types §74.4): the time went, the stretch is not allowed, too many open. */
  | 'bookingTaken'
  | 'rentalStretch'
  | 'bookingLimit'

export type SubmitStep =
  | { kind: 'done'; order: PublicOrder }
  | { kind: 'fields'; byField: Partial<Record<FieldId, string>>; general: string[] }
  | { kind: 'verify'; phone: string }
  | { kind: 'reprice'; message: string }
  /** 409 offers_changed: nothing was placed; price again and show the new total before the shopper confirms. */
  | { kind: 'offers_changed' }
  /** A delivery slot refusal (slot_required, slot_full, slot_closed, slot_too_soon, slots_off …): pick another time. */
  | { kind: 'slot'; code: string }
  /** 422 shipping_method_required / shipping_method_invalid: read the region's methods again and ask for one. */
  | { kind: 'method'; code: 'shipping_method_required' | 'shipping_method_invalid' }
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
  booking_slot_taken: 'bookingTaken',
  rental_stretch_invalid: 'rentalStretch',
  rental_one_unit_per_line: 'rentalStretch',
  booking_limit_per_phone: 'bookingLimit',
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
  // A refused answer: priced again, the cart's line says which answer and why.
  if (code === 'out_of_stock' || code === 'product_unavailable' || code === 'product_inputs_invalid' || code === 'daily_limit_reached' || code === 'item_quantity_above_store_limit')
    return { kind: 'reprice', message }
  if (code === 'offers_changed') return { kind: 'offers_changed' }
  if (SLOT_REFUSALS.has(code)) return { kind: 'slot', code }
  if (code === 'shipping_method_required' || code === 'shipping_method_invalid') return { kind: 'method', code }
  // The message says whether the zone refuses cash or only the chosen method does: shown as it is.
  if (code === 'payment_method_unavailable_in_zone')
    return message ? { kind: 'stop', message: 'codNotInZone', serverMessage: message } : { kind: 'stop', message: 'codNotInZone' }
  if (code.startsWith('coupon_')) return { kind: 'coupon', message }
  const stop = STOPS[code]
  if (stop) return { kind: 'stop', message: stop }
  return message ? { kind: 'stop', message: 'generic', serverMessage: message } : { kind: 'stop', message: 'generic' }
}
