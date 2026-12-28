import type { PublicOrder } from '@/core/contract/curated'

/**
 * The road an order travels, as the order page draws it: received → confirmed → being prepared → shipped → delivered.
 * A pickup order (shipping_method.kind pickup) is never shipped: … → being prepared → ready for pickup → collected.
 */
export const STEP_KEYS = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'] as const
export const PICKUP_STEP_KEYS = ['pending', 'confirmed', 'processing', 'ready_for_pickup', 'collected'] as const
export type StepKey = (typeof STEP_KEYS)[number] | (typeof PICKUP_STEP_KEYS)[number]
export type OrderStep = { key: StepKey; state: 'done' | 'current' | 'todo'; at: string | null }

type Track = Pick<PublicOrder, 'status' | 'timeline'> & { shipping_method?: Pick<PublicOrder['shipping_method'], 'kind'> | null }

/** A pickup order: by its method, or by a pickup status when an older answer has no method. */
export const isPickup = (order: Track): boolean =>
  order.shipping_method?.kind === 'pickup' ||
  order.status === 'ready_for_pickup' ||
  order.status === 'collected' ||
  order.timeline.some((e) => e.status === 'ready_for_pickup' || e.status === 'collected')

/** Where the order got to: its status, or for a closed order the furthest step its timeline reached. */
function reached(order: Track, keys: readonly StepKey[]): number {
  const index = (status: string) => keys.indexOf(status as StepKey)
  const own = index(order.status)
  if (own >= 0) return own
  const seen = order.timeline.map((e) => index(e.status)).filter((i) => i >= 0)
  if (seen.length) return Math.max(...seen)
  return order.status === 'returned' ? keys.length - 1 : 0
}

export function orderSteps(order: Track): OrderStep[] {
  const keys: readonly StepKey[] = isPickup(order) ? PICKUP_STEP_KEYS : STEP_KEYS
  const current = reached(order, keys)
  return keys.map((key, i) => {
    // The latest entry with that status: a later event (a correction, a partial return) keeps the status.
    const last = [...order.timeline].reverse().find((e) => e.status === key)
    return { key, state: i < current ? 'done' : i === current ? 'current' : 'todo', at: last?.at ?? null }
  })
}

/** cancelled / returned: the order left the road. null while it is on it. */
export function endedAs(order: Pick<PublicOrder, 'status'>): 'cancelled' | 'returned' | null {
  return order.status === 'cancelled' || order.status === 'returned' ? order.status : null
}
