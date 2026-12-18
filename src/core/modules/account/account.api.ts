import type { Account, CustomerAddress, CustomerSession, PublicOrder, ReorderResult } from '../../contract/curated'
import type { RequestContext } from '../../shared/http/request-context'
import { isObject, storefrontCall, type CallResult } from '../checkout'

/*
 * The shopper's account calls (spec 2026-12-16), from the browser. Signed-in calls carry the session as a Bearer token;
 * any 401 means the session is gone (the caller clears it).
 */

export type RegisterInput = {
  verification_token: string
  name: string
  password: string
  email?: string | null
  marketing_consent?: boolean
}
export type ProfileInput = { name?: string; email?: string | null; marketing_consent?: boolean }
export type AddressInput = {
  label?: string
  city?: string
  area?: string
  street?: string
  building?: string
  notes?: string
  region?: string
  is_default?: boolean
}

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` })

const isSession = (v: unknown): v is CustomerSession =>
  isObject(v) && typeof v.token === 'string' && isObject(v.customer)
const isAccount = (v: unknown): v is Account => isObject(v) && typeof v.phone === 'string' && typeof v.name === 'string'
const isNothing = (v: unknown): v is null => v === null || v === undefined
const isOrder = (v: unknown): v is PublicOrder => isObject(v) && typeof v.number === 'number'
const isOrderList = (v: unknown): v is PublicOrder[] =>
  Array.isArray(v) && v.every((o) => isObject(o) && typeof o.number === 'number')
const isReorder = (v: unknown): v is ReorderResult =>
  isObject(v) && Array.isArray(v.items) && Array.isArray(v.unavailable)
const isAddress = (v: unknown): v is CustomerAddress =>
  isObject(v) && typeof v.id === 'string' && typeof v.street === 'string'
const isAddressList = (v: unknown): v is CustomerAddress[] => Array.isArray(v) && v.every(isAddress)

// ── Signing in ────────────────────────────────────────────────────────────────

export function login(ctx: RequestContext, phone: string, password: string): Promise<CallResult<CustomerSession>> {
  return storefrontCall(ctx, 'POST', '/auth/login', { body: { phone, password }, accept: isSession })
}

export function register(ctx: RequestContext, input: RegisterInput): Promise<CallResult<CustomerSession>> {
  return storefrontCall(ctx, 'POST', '/auth/register', { body: input, accept: isSession })
}

/** Forgot password: the phone proof stands in for the old one; signs out the other devices. */
export function resetPassword(
  ctx: RequestContext,
  verificationToken: string,
  password: string,
): Promise<CallResult<CustomerSession>> {
  return storefrontCall(ctx, 'POST', '/auth/reset-password', {
    body: { verification_token: verificationToken, password },
    accept: isSession,
  })
}

export function logout(ctx: RequestContext, token: string): Promise<CallResult<null>> {
  return storefrontCall(ctx, 'POST', '/auth/logout', { body: {}, headers: bearer(token), accept: isNothing })
}

/** A wrong current password is 422 (not 401: the session is fine). Signs out the other devices. */
export function changePassword(
  ctx: RequestContext,
  token: string,
  current: string,
  password: string,
): Promise<CallResult<null>> {
  return storefrontCall(ctx, 'POST', '/auth/change-password', {
    body: { current_password: current, password },
    headers: bearer(token),
    accept: isNothing,
  })
}

// ── Me ──────────────────────────────────────────────────────────────────────

export function getMe(ctx: RequestContext, token: string): Promise<CallResult<Account>> {
  return storefrontCall(ctx, 'GET', '/me', { headers: bearer(token), accept: isAccount })
}

export function updateMe(ctx: RequestContext, token: string, input: ProfileInput): Promise<CallResult<Account>> {
  return storefrontCall(ctx, 'PATCH', '/me', { body: input, headers: bearer(token), accept: isAccount })
}

export const ORDERS_PER_PAGE = 10

/** Only orders whose number was proven (placed signed in, or with a code). meta says how many pages. */
export function myOrders(ctx: RequestContext, token: string, page: number): Promise<CallResult<PublicOrder[]>> {
  return storefrontCall(ctx, 'GET', `/me/orders?page=${page}&per_page=${ORDERS_PER_PAGE}`, {
    headers: bearer(token),
    accept: isOrderList,
  })
}

/** One of my orders by its number: 404 when it is not this account's (or its number was never proven). */
export function myOrder(ctx: RequestContext, token: string, number: number): Promise<CallResult<PublicOrder>> {
  return storefrontCall(ctx, 'GET', `/me/orders/${number}`, { headers: bearer(token), accept: isOrder })
}

export function reorder(ctx: RequestContext, token: string, number: number): Promise<CallResult<ReorderResult>> {
  return storefrontCall(ctx, 'POST', `/me/orders/${number}/reorder`, {
    body: {},
    headers: bearer(token),
    accept: isReorder,
  })
}

// ── Addresses ─────────────────────────────────────────────────────────────────

export function listAddresses(ctx: RequestContext, token: string): Promise<CallResult<CustomerAddress[]>> {
  return storefrontCall(ctx, 'GET', '/me/addresses', { headers: bearer(token), accept: isAddressList })
}

export function createAddress(
  ctx: RequestContext,
  token: string,
  input: AddressInput,
): Promise<CallResult<CustomerAddress>> {
  return storefrontCall(ctx, 'POST', '/me/addresses', { body: input, headers: bearer(token), accept: isAddress })
}

/** Changing the wording archives the old address and answers a NEW id; only is_default edits in place. */
export function updateAddress(
  ctx: RequestContext,
  token: string,
  id: string,
  input: AddressInput,
): Promise<CallResult<CustomerAddress>> {
  return storefrontCall(ctx, 'PATCH', `/me/addresses/${encodeURIComponent(id)}`, {
    body: input,
    headers: bearer(token),
    accept: isAddress,
  })
}

/** Archives it: past orders keep their own copy. */
export function deleteAddress(ctx: RequestContext, token: string, id: string): Promise<CallResult<null>> {
  return storefrontCall(ctx, 'DELETE', `/me/addresses/${encodeURIComponent(id)}`, {
    headers: bearer(token),
    accept: isNothing,
  })
}
