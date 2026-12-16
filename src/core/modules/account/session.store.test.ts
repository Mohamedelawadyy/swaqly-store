import { describe, expect, it, vi } from 'vitest'
import type { CustomerSession } from '../../contract/curated'
import { clearSession, readSession, saveSession, subscribeSession, updateSessionCustomer } from './session.store'

function fakeWindow(failing = false) {
  const map = new Map<string, string>()
  const listeners = new Set<(e: StorageEvent) => void>()
  const storage = {
    getItem: (k: string) => {
      if (failing) throw new Error('SecurityError')
      return map.get(k) ?? null
    },
    setItem: (k: string, v: string) => {
      if (failing) throw new Error('QuotaExceeded')
      map.set(k, v)
    },
    removeItem: (k: string) => void map.delete(k),
  }
  const win = {
    localStorage: storage,
    addEventListener: (_: string, fn: (e: StorageEvent) => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: (e: StorageEvent) => void) => listeners.delete(fn),
  } as unknown as Window
  const fire = (key: string) => listeners.forEach((fn) => fn({ key } as StorageEvent))
  return { win, map, fire }
}

const session = (over: Partial<CustomerSession> = {}): CustomerSession => ({
  token: 'demo-session',
  token_type: 'Bearer',
  expires_at: '2099-01-01T00:00:00Z',
  customer: { name: 'منى', phone: '+201001234567', phone_display: '+20 100 123 4567', email: null, marketing_consent: false, credit_balance: 0, points_balance: 0 },
  ...over,
})

describe('session store', () => {
  it('saves and reads per store host', () => {
    const { win } = fakeWindow()
    saveSession(win, 'a.test', session())
    expect(readSession(win, 'a.test')?.token).toBe('demo-session')
    expect(readSession(win, 'b.test')).toBeNull()
    clearSession(win, 'a.test')
    expect(readSession(win, 'a.test')).toBeNull()
  })

  it('an expired session, or junk in storage, is no session', () => {
    const { win, map } = fakeWindow()
    saveSession(win, 'a.test', session({ expires_at: '2020-01-01T00:00:00Z' }))
    expect(readSession(win, 'a.test')).toBeNull()
    map.set('souqly:session:a.test', '{"token":5}')
    expect(readSession(win, 'a.test')).toBeNull()
    map.set('souqly:session:a.test', 'not json')
    expect(readSession(win, 'a.test')).toBeNull()
  })

  it('blocked storage never throws', () => {
    const { win } = fakeWindow(true)
    expect(() => saveSession(win, 'a.test', session())).not.toThrow()
    expect(readSession(win, 'a.test')).toBeNull()
  })

  it('updates the shopper kept with the session', () => {
    const { win } = fakeWindow()
    saveSession(win, 'a.test', session())
    updateSessionCustomer(win, 'a.test', { ...session().customer, name: 'منى علي' })
    expect(readSession(win, 'a.test')?.customer.name).toBe('منى علي')
    expect(readSession(win, 'a.test')?.token).toBe('demo-session')
  })

  it('tells about changes from other tabs, for this store only', () => {
    const { win, fire } = fakeWindow()
    const seen = vi.fn()
    const stop = subscribeSession(win, 'a.test', seen)
    fire('souqly:session:b.test')
    fire('souqly:session:a.test')
    expect(seen).toHaveBeenCalledTimes(1)
    stop()
    fire('souqly:session:a.test')
    expect(seen).toHaveBeenCalledTimes(1)
  })
})
