import type { Account, CustomerSession } from '../../contract/curated'

/*
 * The shopper's session (spec 2026-12-16 §5), per store host in localStorage, like the cart: the API is called from the
 * browser with "Authorization: Bearer". Expired or unreadable means signed out. Blocked storage never throws.
 */

const key = (host: string) => `souqly:session:${host}`

const isSession = (v: unknown): v is CustomerSession => {
  if (typeof v !== 'object' || v === null) return false
  const s = v as Record<string, unknown>
  return typeof s.token === 'string' && s.token !== '' && typeof s.expires_at === 'string' && typeof s.customer === 'object' && s.customer !== null
}

export function readSession(target: Window, host: string, now: Date = new Date()): CustomerSession | null {
  let saved: unknown
  try {
    const raw = target.localStorage.getItem(key(host))
    saved = raw === null ? null : JSON.parse(raw)
  } catch {
    return null
  }
  if (!isSession(saved)) return null
  const ends = Date.parse(saved.expires_at)
  return Number.isNaN(ends) || ends <= now.getTime() ? null : saved
}

export function saveSession(target: Window, host: string, session: CustomerSession): void {
  try {
    target.localStorage.setItem(key(host), JSON.stringify(session))
  } catch {
    // Blocked or full: signed in for this page only.
  }
}

export function clearSession(target: Window, host: string): void {
  try {
    target.localStorage.removeItem(key(host))
  } catch {
    // Nothing to forget.
  }
}

/** After the profile is saved: the session keeps the shopper as they are now. */
export function updateSessionCustomer(target: Window, host: string, customer: Account): void {
  const current = readSession(target, host)
  if (current) saveSession(target, host, { ...current, customer })
}

/** Calls onChange when another tab of this store signs in or out; returns the unsubscribe. */
export function subscribeSession(target: Window, host: string, onChange: () => void): () => void {
  const listener = (event: StorageEvent) => {
    if (event.key === key(host) || event.key === null) onChange()
  }
  target.addEventListener('storage', listener)
  return () => target.removeEventListener('storage', listener)
}
