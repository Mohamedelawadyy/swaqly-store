import { http, HttpResponse, type HttpHandler } from 'msw'
import type { Account, CustomerAddress, PublicOrder } from '../../contract/curated'
import order from '../../test/fixtures/order.demo.json'
import { apiUrl, ok } from '../../mocks/http'
import { MOCK_SESSION_TOKEN } from './mock-session'

/** The demo shopper: this number and password sign in; 01000000008 has no account (sign up with it). */
export const MOCK_ACCOUNT_PHONE = '01001234567'
export const MOCK_PASSWORD = 'secret123'
export { MOCK_SESSION_TOKEN }
export const MOCK_NEW_PHONE = '01000000008'

const SHIRT = '01a20f95-7cdb-7cb8-8b9a-68a2364ee8f2'
const SHIRT_S = '01a20f95-7ce1-7b7c-837f-21a10e7ab98b'

const failWith = (status: number, code: string, message: string, errors: unknown = null) =>
  HttpResponse.json({ success: false, message, data: null, errors, code }, { status })

/** "0100…", "+20100…" or a mock proof "proof-+20100…" → the local form. */
const local = (raw: string) => raw.replace(/^proof-/, '').replace(/^\+20/, '0')

const baseAccount = (): Account => ({
  name: 'منى سامي',
  phone: '+201001234567',
  phone_display: '+20 100 123 4567',
  email: null,
  marketing_consent: false,
  credit_balance: 0,
  points_balance: 0,
})

const baseAddresses = (): CustomerAddress[] => [
  {
    id: 'addr-home',
    format: 'structured',
    label: 'البيت',
    city: 'القاهرة',
    area: 'المعادي',
    street: '9 شارع 233',
    building: 'عمارة 4، الدور 3',
    notes: null,
    region: 'EG-C',
    is_default: true,
    last_used_at: '2026-11-23T10:00:00Z',
  },
]

let account = baseAccount()
let password = MOCK_PASSWORD
let addresses = baseAddresses()
let nextId = 1

/** Back to the demo shopper as they start (tests call it before each). */
export function resetAccountMocks(): void {
  account = baseAccount()
  password = MOCK_PASSWORD
  addresses = baseAddresses()
  nextId = 1
}

const session = (customer: Account = account) => ({
  token: MOCK_SESSION_TOKEN,
  token_type: 'Bearer',
  expires_at: new Date(Date.now() + 90 * 24 * 3600 * 1000).toISOString(),
  customer,
})

/** Twelve past orders: the demo order and older ones, newest first. */
const ORDERS: PublicOrder[] = Array.from({ length: 12 }, (_, i) => {
  const o = order as unknown as PublicOrder
  if (i === 0) return { ...o, status: 'delivered', due_amount: 0 } as PublicOrder
  return {
    ...o,
    number: o.number - i * 7,
    tracking_token: `demo-token-${i}`,
    placed_at: new Date(Date.parse(o.placed_at) - i * 86400000 * 5).toISOString(),
    status: i === 2 ? 'cancelled' : 'delivered',
  } as PublicOrder
})

const signedIn = (request: Request) => request.headers.get('authorization') === `Bearer ${MOCK_SESSION_TOKEN}`
const unauthenticated = () => failWith(401, 'unauthenticated', 'سجّل الدخول')

type Body = Record<string, unknown>
const body = async (request: Request): Promise<Body> => ((await request.json().catch(() => ({}))) as Body) ?? {}

export const accountHandlers: HttpHandler[] = [
  http.post(apiUrl('/auth/login'), async ({ request }) => {
    const b = await body(request)
    if (local(String(b.phone ?? '')) === MOCK_ACCOUNT_PHONE && b.password === password) return ok(session())
    return failWith(401, 'invalid_credentials', 'رقم الموبايل أو كلمة المرور غير صحيحة.')
  }),

  http.post(apiUrl('/auth/register'), async ({ request }) => {
    const b = await body(request)
    const phone = local(String(b.verification_token ?? ''))
    if (!String(b.verification_token ?? '').startsWith('proof-'))
      return failWith(422, 'verification_expired', 'أكّد الرقم تاني')
    if (phone === MOCK_ACCOUNT_PHONE) return failWith(409, 'account_exists', 'الرقم ده عليه حساب')
    // One shopper at a time in the mocks: the new account is now the one /me answers for.
    account = {
      ...baseAccount(),
      name: String(b.name ?? ''),
      phone: `+20${phone.slice(1)}`,
      phone_display: `+20 ${phone.slice(1)}`,
    }
    return ok(session(account), 201)
  }),

  http.post(apiUrl('/auth/reset-password'), async ({ request }) => {
    const b = await body(request)
    if (local(String(b.verification_token ?? '')) !== MOCK_ACCOUNT_PHONE)
      return failWith(404, 'account_not_found', 'الرقم ده مالوش حساب')
    password = String(b.password ?? '')
    return ok(session())
  }),

  http.post(apiUrl('/auth/logout'), ({ request }) => (signedIn(request) ? ok(null) : unauthenticated())),

  http.post(apiUrl('/auth/change-password'), async ({ request }) => {
    if (!signedIn(request)) return unauthenticated()
    const b = await body(request)
    if (b.current_password !== password)
      return failWith(422, 'validation_failed', 'كلمة المرور الحالية غير صحيحة.', {
        current_password: ['كلمة المرور الحالية غير صحيحة.'],
      })
    password = String(b.password ?? '')
    return ok(null)
  }),

  http.get(apiUrl('/me'), ({ request }) => (signedIn(request) ? ok(account) : unauthenticated())),

  http.patch(apiUrl('/me'), async ({ request }) => {
    if (!signedIn(request)) return unauthenticated()
    const b = await body(request)
    account = {
      ...account,
      ...(typeof b.name === 'string' ? { name: b.name } : {}),
      ...('email' in b ? { email: (b.email as string | null) || null } : {}),
      ...(typeof b.marketing_consent === 'boolean' ? { marketing_consent: b.marketing_consent } : {}),
    }
    return ok(account)
  }),

  http.get(apiUrl('/me/orders'), ({ request }) => {
    if (!signedIn(request)) return unauthenticated()
    const url = new URL(request.url)
    const perPage = Number(url.searchParams.get('per_page') ?? 10)
    const page = Number(url.searchParams.get('page') ?? 1)
    const lastPage = Math.max(1, Math.ceil(ORDERS.length / perPage))
    return HttpResponse.json({
      success: true,
      message: 'ok',
      data: ORDERS.slice((page - 1) * perPage, page * perPage),
      errors: null,
      code: null,
      meta: { current_page: page, per_page: perPage, total: ORDERS.length, last_page: lastPage },
    })
  }),

  http.get(apiUrl('/me/orders/:number'), ({ request, params }) => {
    if (!signedIn(request)) return unauthenticated()
    const found = ORDERS.find((o) => String(o.number) === params.number)
    return found ? ok(found) : failWith(404, 'not_found', 'مش موجود')
  }),

  http.post(apiUrl('/me/orders/:number/reorder'), ({ request, params }) => {
    if (!signedIn(request)) return unauthenticated()
    if (!ORDERS.some((o) => String(o.number) === params.number)) return failWith(404, 'not_found', 'مش موجود')
    return ok({
      items: [{ product_id: SHIRT, variant_id: SHIRT_S, quantity: 1 }],
      unavailable: [{ name: 'كوب سيراميك', options: {} }],
    })
  }),

  http.get(apiUrl('/me/addresses'), ({ request }) => (signedIn(request) ? ok(addresses) : unauthenticated())),

  http.post(apiUrl('/me/addresses'), async ({ request }) => {
    if (!signedIn(request)) return unauthenticated()
    const b = await body(request)
    const first = addresses.length === 0
    const made: CustomerAddress = {
      id: `addr-${nextId++}`,
      format: 'structured',
      label: (b.label as string) || null,
      city: String(b.city ?? ''),
      area: (b.area as string) || null,
      street: String(b.street ?? ''),
      building: (b.building as string) || null,
      notes: (b.notes as string) || null,
      region: (b.region as string) || 'unknown',
      is_default: first || b.is_default === true,
      last_used_at: null,
    }
    if (made.is_default) addresses = addresses.map((a) => ({ ...a, is_default: false }))
    addresses = [...addresses, made]
    return ok(made, 201)
  }),

  http.patch(apiUrl('/me/addresses/:id'), async ({ request, params }) => {
    if (!signedIn(request)) return unauthenticated()
    const found = addresses.find((a) => a.id === params.id)
    if (!found) return failWith(404, 'not_found', 'مش موجود')
    const b = await body(request)
    if (b.is_default === false && found.is_default) {
      return failWith(422, 'validation_failed', 'لازم يفضل عنوان افتراضي', {
        address_default_required: ['اختار عنوان تاني يبقى الافتراضي'],
      })
    }
    const wording = Object.keys(b).some((k) => k !== 'is_default')
    const changed: CustomerAddress = {
      ...found,
      ...(Object.fromEntries(Object.entries(b).filter(([k]) => k !== 'is_default')) as Partial<CustomerAddress>),
      id: wording ? `addr-${nextId++}` : found.id,
      is_default: b.is_default === true ? true : found.is_default,
    }
    if (b.is_default === true) addresses = addresses.map((a) => ({ ...a, is_default: false }))
    addresses = addresses.map((a) => (a.id === found.id ? changed : a))
    return ok(changed)
  }),

  http.delete(apiUrl('/me/addresses/:id'), ({ request, params }) => {
    if (!signedIn(request)) return unauthenticated()
    const found = addresses.find((a) => a.id === params.id)
    if (!found) return failWith(404, 'not_found', 'مش موجود')
    addresses = addresses.filter((a) => a.id !== found.id)
    if (found.is_default && addresses[0]) addresses[0] = { ...addresses[0], is_default: true }
    return ok(null)
  }),
]
