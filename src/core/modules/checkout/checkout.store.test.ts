import { describe, expect, it } from 'vitest'
import type { PlaceOrderInput } from '../../contract/curated'
import {
  attemptKey,
  clearDraft,
  clearPhoneProof,
  fingerprint,
  forgetAttempt,
  readDraft,
  readOrders,
  readPhoneProof,
  rememberOrder,
  savePhoneProof,
  saveDraft,
} from './checkout.store'
import { normalizePhone } from './phone'

function memoryStorage(failing = false): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (k) => {
      if (failing) throw new Error('SecurityError')
      return map.get(k) ?? null
    },
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => void map.delete(k),
    setItem: (k, v) => {
      if (failing) throw new Error('QuotaExceededError')
      map.set(k, String(v))
    },
  }
}

const host = 'shop.test'
const fakeWindow = (failing = false) =>
  ({ localStorage: memoryStorage(failing), sessionStorage: memoryStorage(failing) }) as unknown as Window

const body: PlaceOrderInput = { items: [{ product_id: 'p', variant_id: null, quantity: 1 }], customer: { name: 'منى', phone: '0100' } }
const day = 24 * 3600 * 1000

describe('attempt key', () => {
  it('stays the same for one fingerprint and changes with the body', () => {
    const w = fakeWindow()
    const first = attemptKey(w, host, 'a')
    expect(attemptKey(w, host, 'a')).toBe(first)
    const second = attemptKey(w, host, 'b')
    expect(second).not.toBe(first)
    expect(second).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('is new after forgetAttempt', () => {
    const w = fakeWindow()
    const first = attemptKey(w, host, 'a')
    forgetAttempt(w, host)
    expect(attemptKey(w, host, 'a')).not.toBe(first)
  })

  it('still works, in memory, when storage is blocked', () => {
    const w = fakeWindow(true)
    const first = attemptKey(w, host, 'a')
    expect(first).toMatch(/^[0-9a-f-]{36}$/)
    expect(attemptKey(w, host, 'a')).toBe(first)
    expect(() => forgetAttempt(w, host)).not.toThrow()
  })
})

describe('fingerprint', () => {
  it('ignores the phone proof and the order of keys', () => {
    const reordered = { customer: { phone: '0100', name: 'منى' }, items: body.items } as PlaceOrderInput
    expect(fingerprint({ ...body, phone_verification_token: 'x' })).toBe(fingerprint(reordered))
    expect(fingerprint({ ...body, customer_notes: 'n' })).not.toBe(fingerprint(body))
  })
})

describe('phone proof', () => {
  it('readPhoneProof ignores another number and expired proofs', () => {
    const w = fakeWindow()
    const tomorrow = new Date(Date.now() + day).toISOString()
    savePhoneProof(w, host, { phone: '+201001234567', typed: '01001234567', token: 't', expires_at: tomorrow })
    expect(readPhoneProof(w, host, '0100 123 4567')).toBe('t')
    expect(readPhoneProof(w, host, '+20 100 123 4567')).toBe('t')
    expect(readPhoneProof(w, host, '01112223333')).toBeNull()

    const yesterday = new Date(Date.now() - day).toISOString()
    savePhoneProof(w, host, { phone: '+201001234567', typed: '01001234567', token: 't', expires_at: yesterday })
    expect(readPhoneProof(w, host, '01001234567')).toBeNull()
  })

  it('is gone after clearPhoneProof', () => {
    const w = fakeWindow()
    savePhoneProof(w, host, { phone: '+201001234567', typed: '01001234567', token: 't', expires_at: new Date(Date.now() + day).toISOString() })
    clearPhoneProof(w, host)
    expect(readPhoneProof(w, host, '01001234567')).toBeNull()
  })
})

describe('draft', () => {
  it('saves, reads and clears the typed values', () => {
    const w = fakeWindow()
    expect(readDraft(w, host)).toBeNull()
    saveDraft(w, host, { name: 'منى', marketing_consent: true })
    expect(readDraft(w, host)).toEqual({ name: 'منى', marketing_consent: true })
    clearDraft(w, host)
    expect(readDraft(w, host)).toBeNull()
  })
})

describe('rememberOrder', () => {
  it('keeps the newest 20 and replaces a duplicate token', () => {
    const w = fakeWindow()
    for (let n = 1; n <= 22; n++) rememberOrder(w, host, { number: n, tracking_token: `t${n}`, placed_at: '2026-12-15' })
    rememberOrder(w, host, { number: 99, tracking_token: 't10', placed_at: '2026-12-16' })
    const saved = JSON.parse(w.localStorage.getItem(`souqly:orders:${host}`)!) as { number: number; tracking_token: string }[]
    expect(saved).toHaveLength(20)
    expect(saved[0]).toMatchObject({ number: 99, tracking_token: 't10' })
    expect(saved[1]!.number).toBe(22)
    expect(saved.filter((o) => o.tracking_token === 't10')).toHaveLength(1)
  })

  it('readOrders returns what rememberOrder saved, newest first', () => {
    const w = fakeWindow()
    expect(readOrders(w, host)).toEqual([])
    rememberOrder(w, host, { number: 1, tracking_token: 'a', placed_at: '2026-12-15' })
    rememberOrder(w, host, { number: 2, tracking_token: 'b', placed_at: '2026-12-16' })
    expect(readOrders(w, host).map((o) => o.tracking_token)).toEqual(['b', 'a'])
  })

  it('readOrders gives [] for broken storage', () => {
    const w = fakeWindow()
    w.localStorage.setItem(`souqly:orders:${host}`, '{"x":1}')
    expect(readOrders(w, host)).toEqual([])
    w.localStorage.setItem(`souqly:orders:${host}`, '[{"number":1},null,{"number":2,"tracking_token":"z","placed_at":"x"}]')
    expect(readOrders(w, host).map((o) => o.tracking_token)).toEqual(['z'])
    expect(readOrders(fakeWindow(true), host)).toEqual([])
  })
})

describe('blocked storage', () => {
  it('never throws', () => {
    const w = fakeWindow(true)
    expect(() => {
      saveDraft(w, host, { name: 'x' })
      readDraft(w, host)
      clearDraft(w, host)
      savePhoneProof(w, host, { phone: '+20', typed: '0', token: 't', expires_at: '2099-01-01' })
      readPhoneProof(w, host, '0')
      clearPhoneProof(w, host)
      rememberOrder(w, host, { number: 1, tracking_token: 't', placed_at: 'x' })
    }).not.toThrow()
  })
})

describe('normalizePhone', () => {
  it('strips spaces, dashes and parentheses', () => {
    expect(normalizePhone(' (+20) 100-123 4567 ')).toBe('+201001234567')
  })
})
