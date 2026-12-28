import { describe, expect, it } from 'vitest'
import type { PublicOrder } from '@/core/contract/curated'
import { endedAs, orderSteps } from './order-steps'

type Entry = PublicOrder['timeline'][number]
const at = (status: Entry['status'], when: string, event: Entry['event'] = 'status_changed'): Entry => ({ event, status, at: when })

describe('orderSteps', () => {
  it('a shipped order: three done, shipped current, delivered to come, each with its latest time', () => {
    const timeline = [
      at('pending', '2026-12-10T10:00:00Z'),
      at('confirmed', '2026-12-10T12:00:00Z'),
      at('processing', '2026-12-11T09:00:00Z'),
      at('processing', '2026-12-11T15:00:00Z', 'money_corrected'),
      at('shipped', '2026-12-12T08:00:00Z'),
    ]
    expect(orderSteps({ status: 'shipped', timeline })).toEqual([
      { key: 'pending', state: 'done', at: '2026-12-10T10:00:00Z' },
      { key: 'confirmed', state: 'done', at: '2026-12-10T12:00:00Z' },
      { key: 'processing', state: 'done', at: '2026-12-11T15:00:00Z' },
      { key: 'shipped', state: 'current', at: '2026-12-12T08:00:00Z' },
      { key: 'delivered', state: 'todo', at: null },
    ])
    expect(endedAs({ status: 'shipped' })).toBeNull()
  })

  it('a pending order with no timeline', () => {
    expect(orderSteps({ status: 'pending', timeline: [] }).map((s) => s.state)).toEqual(['current', 'todo', 'todo', 'todo', 'todo'])
  })

  it('a cancelled order stops at the last step it reached', () => {
    const order = { status: 'cancelled' as const, timeline: [at('pending', 'a'), at('confirmed', 'b'), at('cancelled', 'c')] }
    expect(orderSteps(order).map((s) => s.state)).toEqual(['done', 'current', 'todo', 'todo', 'todo'])
    expect(endedAs(order)).toBe('cancelled')
  })

  it('a pickup order is never shipped: ready for pickup, then collected', () => {
    const pickup = { kind: 'pickup' as const }
    const order = { status: 'ready_for_pickup' as const, shipping_method: pickup, timeline: [at('pending', 'a'), at('processing', 'b'), at('ready_for_pickup', 'c')] }
    expect(orderSteps(order).map((s) => [s.key, s.state])).toEqual([
      ['pending', 'done'],
      ['confirmed', 'done'],
      ['processing', 'done'],
      ['ready_for_pickup', 'current'],
      ['collected', 'todo'],
    ])
    // Not yet ready: known by its method alone.
    expect(orderSteps({ status: 'confirmed', shipping_method: pickup, timeline: [] }).map((s) => s.key)).toContain('collected')
    expect(orderSteps({ status: 'collected', timeline: [] }).at(-1)).toEqual({ key: 'collected', state: 'current', at: null })
  })

  it('a returned order reached delivery first', () => {
    const order = {
      status: 'returned' as const,
      timeline: [at('pending', 'a'), at('confirmed', 'b'), at('processing', 'c'), at('shipped', 'd'), at('delivered', 'e'), at('returned', 'f')],
    }
    expect(orderSteps(order).at(-1)).toEqual({ key: 'delivered', state: 'current', at: 'e' })
    expect(endedAs(order)).toBe('returned')
  })
})
