import { describe, expect, it } from 'vitest'
import type { CheckoutFormToken } from '@/core/contract/curated'
import type { CallResult } from '@/core/modules/checkout'
import { FormTokenKeeper } from './form-token'

/** A token issued at the fake clock's now, usable after `ready` ms, for `life` ms and `uses` requests. */
function setup({ ready = 3000, life = 3_600_000, uses = 5, fail = false } = {}) {
  let clock = 1_000_000
  const slept: number[] = []
  let calls = 0
  const keeper = new FormTokenKeeper(true, {
    now: () => clock,
    sleep: async (ms) => {
      slept.push(ms)
      clock += ms
    },
    fetch: async (): Promise<CallResult<CheckoutFormToken>> => {
      calls += 1
      if (fail) return { ok: false, status: 500, code: 'http_error', message: '', errors: null }
      // The server's clock is an hour off: only the spans count.
      const issued = Date.UTC(2026, 11, 28, 10)
      return {
        ok: true,
        status: 200,
        data: {
          form_token: `t${calls}`,
          issued_at: new Date(issued).toISOString(),
          usable_from: new Date(issued + ready).toISOString(),
          expires_at: new Date(issued + life).toISOString(),
          max_uses: uses,
          mode: 'on',
          min_fill_seconds: ready / 1000,
          honeypot_field: 'website',
          turnstile: 'off',
        },
      }
    },
  })
  return { keeper, slept, calls: () => calls, tick: (ms: number) => (clock += ms) }
}

describe('FormTokenKeeper', () => {
  it('sends nothing but the empty hidden field while the check is off', async () => {
    const keeper = new FormTokenKeeper(false, { fetch: () => Promise.reject(new Error('not asked')) })
    keeper.start()
    expect(await keeper.take()).toEqual({ website: '' })
  })

  it('takes the token when the form opens, and waits until it may be sent', async () => {
    const { keeper, slept, calls, tick } = setup()
    keeper.start()
    tick(1000)
    expect(await keeper.take()).toEqual({ form_token: 't1', website: '' })
    expect(slept).toEqual([2000])
    expect(calls()).toBe(1)
    // Ready now: no more waiting, the same token.
    expect(await keeper.take()).toEqual({ form_token: 't1', website: '' })
    expect(slept).toEqual([2000])
  })

  it('takes a new one past its uses, near its end, or after a refusal', async () => {
    const { keeper, calls, tick } = setup({ ready: 0, uses: 2, life: 120_000 })
    await keeper.take()
    await keeper.take()
    expect((await keeper.take()).form_token).toBe('t2')
    tick(100_000)
    expect((await keeper.take()).form_token).toBe('t3')
    keeper.forget()
    expect((await keeper.take()).form_token).toBe('t4')
    expect(calls()).toBe(4)
  })

  it('still sends the request when the token could not be had', async () => {
    const { keeper } = setup({ fail: true })
    expect(await keeper.take()).toEqual({ website: '' })
  })
})
