import type { PublicOrder } from '@/core/contract/curated'

/** The road an order travels, as the order page draws it: received → confirmed → being prepared → shipped → delivered. */
export const STEP_KEYS = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'] as const
export type StepKey = (typeof STEP_KEYS)[number]
export type OrderStep = { key: StepKey; state: 'done' | 'current' | 'todo'; at: string | null }

type Track = Pick<PublicOrder, 'status' | 'timeline'>

const stepIndex = (status: string) => STEP_KEYS.indexOf(status as StepKey)

/** Where the order got to: its status, or for a closed order the furthest step its timeline reached. */
function reached(order: Track): number {
  const own = stepIndex(order.status)
  if (own >= 0) return own
  const seen = order.timeline.map((e) => stepIndex(e.status)).filter((i) => i >= 0)
  if (seen.length) return Math.max(...seen)
  return order.status === 'returned' ? STEP_KEYS.length - 1 : 0
}

export function orderSteps(order: Track): OrderStep[] {
  const current = reached(order)
  return STEP_KEYS.map((key, i) => {
    // The latest entry with that status: a later event (a correction, a partial return) keeps the status.
    const last = [...order.timeline].reverse().find((e) => e.status === key)
    return { key, state: i < current ? 'done' : i === current ? 'current' : 'todo', at: last?.at ?? null }
  })
}

/** cancelled / returned: the order left the road. null while it is on it. */
export function endedAs(order: Pick<PublicOrder, 'status'>): 'cancelled' | 'returned' | null {
  return order.status === 'cancelled' || order.status === 'returned' ? order.status : null
}
