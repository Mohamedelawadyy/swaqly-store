import type { PlaceOrderInput } from '../../contract/curated'
import { normalizePhone } from './phone'

/*
 * What the checkout keeps in the browser, per store host: the attempt's Idempotency-Key and the typed draft
 * (sessionStorage: this tab only), the phone proof and the orders placed here (localStorage). Callers pass the window.
 * Blocked or full storage never throws: the checkout keeps working, it only forgets sooner.
 */

const attemptStorageKey = (host: string) => `souqly:checkout-attempt:${host}`
const draftKey = (host: string) => `souqly:checkout-draft:${host}`
const proofKey = (host: string) => `souqly:phone-proof:${host}`
const ordersKey = (host: string) => `souqly:orders:${host}`
const MAX_ORDERS = 20

function read(storage: () => Storage, key: string): unknown {
  try {
    const raw = storage().getItem(key)
    return raw === null ? null : (JSON.parse(raw) as unknown)
  } catch {
    return null
  }
}

function write(storage: () => Storage, key: string, value: unknown): void {
  try {
    storage().setItem(key, JSON.stringify(value))
  } catch {
    // Blocked or full: the value lives only as long as the page.
  }
}

function remove(storage: () => Storage, key: string): void {
  try {
    storage().removeItem(key)
  } catch {
    // Nothing to forget.
  }
}

// ── Attempt key ─────────────────────────────────────────────────────────────

type Attempt = { fingerprint: string; key: string }
/** For storage that refuses writes: the attempt still holds for the page's life. */
const memoryAttempts = new WeakMap<object, Map<string, Attempt>>()

const isAttempt = (v: unknown): v is Attempt =>
  typeof v === 'object' && v !== null && typeof (v as Attempt).key === 'string' && typeof (v as Attempt).fingerprint === 'string'

/** Same body (fingerprint) → same key, so a retry after a dropped connection lands on the same order. */
export function attemptKey(target: Window, host: string, fingerprint: string): string {
  const memory = memoryAttempts.get(target)?.get(host)
  const saved = read(() => target.sessionStorage, attemptStorageKey(host))
  const current = isAttempt(saved) ? saved : memory
  if (current && current.fingerprint === fingerprint) return current.key

  const next: Attempt = { fingerprint, key: crypto.randomUUID() }
  write(() => target.sessionStorage, attemptStorageKey(host), next)
  if (!memoryAttempts.has(target)) memoryAttempts.set(target, new Map())
  memoryAttempts.get(target)!.set(host, next)
  return next.key
}

export function forgetAttempt(target: Window, host: string): void {
  remove(() => target.sessionStorage, attemptStorageKey(host))
  memoryAttempts.get(target)?.delete(host)
}

/**
 * Stable JSON (sorted keys) of the body without the phone proof and the bot check's fields: the proof arriving, or a fresh
 * form token, does not make a new attempt (a retry must land on the same order).
 */
export function fingerprint(body: PlaceOrderInput): string {
  const rest: Record<string, unknown> = { ...body }
  delete rest.phone_verification_token
  delete rest.form_token
  delete rest.website
  return JSON.stringify(sorted(rest))
}

function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted)
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((k) => [k, sorted((value as Record<string, unknown>)[k])]),
  )
}

// ── Phone proof ─────────────────────────────────────────────────────────────

type Proof = { phone: string; typed: string; token: string; expires_at: string }
const isProof = (v: unknown): v is Proof =>
  typeof v === 'object' &&
  v !== null &&
  ['phone', 'typed', 'token', 'expires_at'].every((k) => typeof (v as Record<string, unknown>)[k] === 'string')

/** The saved proof's token, only for the same number (as typed, or its E.164 form) and only while it lasts. */
export function readPhoneProof(target: Window, host: string, phone: string, now: Date = new Date()): string | null {
  const proof = read(() => target.localStorage, proofKey(host))
  if (!isProof(proof)) return null
  const typed = normalizePhone(phone)
  if (typed === '' || (typed !== normalizePhone(proof.typed) && typed !== normalizePhone(proof.phone))) return null
  const expires = Date.parse(proof.expires_at)
  if (!Number.isFinite(expires) || expires <= now.getTime()) return null
  return proof.token
}

export function savePhoneProof(target: Window, host: string, proof: Proof): void {
  write(() => target.localStorage, proofKey(host), proof)
}

export function clearPhoneProof(target: Window, host: string): void {
  remove(() => target.localStorage, proofKey(host))
}

// ── Draft ───────────────────────────────────────────────────────────────────

export function readDraft(target: Window, host: string): Record<string, string | boolean> | null {
  const draft = read(() => target.sessionStorage, draftKey(host))
  if (typeof draft !== 'object' || draft === null || Array.isArray(draft)) return null
  const out: Record<string, string | boolean> = {}
  for (const [k, v] of Object.entries(draft)) if (typeof v === 'string' || typeof v === 'boolean') out[k] = v
  return out
}

export function saveDraft(target: Window, host: string, values: Record<string, string | boolean>): void {
  write(() => target.sessionStorage, draftKey(host), values)
}

export function clearDraft(target: Window, host: string): void {
  remove(() => target.sessionStorage, draftKey(host))
}

// ── Orders placed here ──────────────────────────────────────────────────────

export type PlacedOrder = { number: number; tracking_token: string; placed_at: string }

export function rememberOrder(target: Window, host: string, order: PlacedOrder): void {
  const saved = read(() => target.localStorage, ordersKey(host))
  const list = Array.isArray(saved) ? (saved as PlacedOrder[]).filter((o) => o?.tracking_token !== order.tracking_token) : []
  write(() => target.localStorage, ordersKey(host), [order, ...list].slice(0, MAX_ORDERS))
}

/** The orders placed from this browser, newest first; anything unreadable is left out. */
export function readOrders(target: Window, host: string): PlacedOrder[] {
  const saved = read(() => target.localStorage, ordersKey(host))
  if (!Array.isArray(saved)) return []
  return (saved as unknown[])
    .filter((o): o is PlacedOrder => typeof o === 'object' && o !== null && typeof (o as PlacedOrder).tracking_token === 'string' && (o as PlacedOrder).tracking_token !== '')
    .slice(0, MAX_ORDERS)
}
