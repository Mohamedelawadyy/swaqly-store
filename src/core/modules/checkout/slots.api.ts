import type { DeliverySlotList } from '../../contract/curated'
import type { RequestContext } from '../../shared/http/request-context'
import { isObject, storefrontCall, type CallResult } from './storefront-call'

/**
 * GET /storefront/slots?date=Y-m-d: a menu store's delivery slots for one of its dates (backend reply 2026-12-25 §5.3).
 * Only an available slot can be chosen; its starts_at goes with the quote and the order exactly as it came.
 */

const isSlotList = (value: unknown): value is DeliverySlotList =>
  isObject(value) && typeof value.date === 'string' && Array.isArray(value.dates) && Array.isArray(value.slots)

export function fetchSlots(ctx: RequestContext, date: string, signal?: AbortSignal): Promise<CallResult<DeliverySlotList>> {
  return storefrontCall(ctx, 'GET', `/slots?date=${encodeURIComponent(date)}`, { signal, accept: isSlotList })
}

/** Slot refusals on the quote and the order: the times are read again and the picker asks for another. */
export const SLOT_REFUSALS = new Set(['slot_required', 'slot_invalid', 'slot_date_out_of_range', 'slot_too_soon', 'slot_full', 'slot_closed', 'slots_off'])
