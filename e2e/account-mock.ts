import type { Page, Route } from '@playwright/test'
import order from '../src/core/test/fixtures/order.demo.json' with { type: 'json' }

/**
 * The account pages call the backend from the browser, which the server's MSW never sees: answer them here, the way the
 * dev mocks do (account.mocks.ts). 01001234567 with secret123 signs in; the session token is demo-session.
 */
export const ACCOUNT_PHONE = '01001234567'
export const ACCOUNT_PASSWORD = 'secret123'
export const SESSION_TOKEN = 'demo-session'

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, PATCH, DELETE' }
const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) })
const ok = (route: Route, data: unknown, status = 200, meta?: unknown) =>
  json(route, status, { success: true, message: 'ok', data, errors: null, code: null, ...(meta ? { meta } : {}) })
const failWith = (route: Route, status: number, code: string, errors: unknown = null) =>
  json(route, status, { success: false, message: code, data: null, errors, code })

export const customer = () => ({
  name: 'منى سامي',
  phone: '+201001234567',
  phone_display: '+20 100 123 4567',
  email: null,
  marketing_consent: false,
  credit_balance: 0,
  points_balance: 0,
})

/** The session as the browser keeps it, for a test that starts signed in. */
export const storedSession = () => ({ token: SESSION_TOKEN, token_type: 'Bearer', expires_at: '2099-01-01T00:00:00Z', customer: customer() })

type Saved = { id: string; is_default: boolean; [part: string]: unknown }

const home: Saved = {
  id: 'addr-home',
  label: 'البيت',
  city: 'القاهرة',
  area: 'المعادي',
  street: '9 شارع 233',
  building: 'عمارة 4، الدور 3',
  notes: null,
  region: 'EG-C',
  is_default: true,
  last_used_at: '2026-11-23T10:00:00Z',
}

/** Answers sign-in, /me, my orders and the address book. The state lives as long as the page. */
export async function mockAccount(page: Page): Promise<void> {
  let me = customer()
  let book: Saved[] = [{ ...home }]
  let next = 1
  const local = (raw: string) => raw.replace(/^\+20/, '0')
  const session = () => ({ token: SESSION_TOKEN, token_type: 'Bearer', expires_at: '2099-01-01T00:00:00Z', customer: me })

  await page.route(
    (url) => /\/storefront\/(auth|me)(\/|$)/.test(url.pathname),
    async (route) => {
      const request = route.request()
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
      const path = new URL(request.url()).pathname.replace(/^.*\/storefront/, '')
      const method = request.method()
      const body = (request.postDataJSON() ?? {}) as Record<string, unknown>

      if (path === '/auth/login') {
        return local(String(body.phone ?? '')) === ACCOUNT_PHONE && body.password === ACCOUNT_PASSWORD
          ? ok(route, session())
          : failWith(route, 401, 'invalid_credentials')
      }
      if (request.headers()['authorization'] !== `Bearer ${SESSION_TOKEN}`) return failWith(route, 401, 'unauthenticated')
      if (path === '/auth/logout') return ok(route, null)
      if (path === '/me' && method === 'GET') return ok(route, me)
      if (path === '/me' && method === 'PATCH') {
        me = { ...me, ...(body as Partial<typeof me>) }
        return ok(route, me)
      }
      if (path === '/me/orders') return ok(route, [{ ...order, status: 'delivered', due_amount: 0 }], 200, { current_page: 1, per_page: 10, total: 1, last_page: 1 })
      if (path === '/me/addresses' && method === 'GET') return ok(route, book)
      if (path === '/me/addresses' && method === 'POST') {
        const added: Saved = { ...home, label: null, area: null, building: null, region: 'unknown', last_used_at: null, ...body, id: `addr-${next++}`, is_default: book.length === 0 }
        book = [...book, added]
        return ok(route, added, 201)
      }
      const id = path.match(/^\/me\/addresses\/([^/]+)$/)?.[1]
      if (id && method === 'DELETE') {
        book = book.filter((a) => a.id !== id)
        if (book.length && !book.some((a) => a.is_default)) book[0] = { ...book[0]!, is_default: true }
        return ok(route, null)
      }
      return failWith(route, 404, 'not_found')
    },
  )
}
