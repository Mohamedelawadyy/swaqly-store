import { beforeEach, describe, expect, it } from 'vitest'
import { API, ctx, http, HttpResponse, mockApi } from '@/core/test/api'
import { checkoutHandlers, MOCK_OTP_CODE } from '@/core/modules/checkout/checkout.mocks'
import { verifyOtp } from '../checkout'
import {
  accountHandlers,
  MOCK_ACCOUNT_PHONE,
  MOCK_NEW_PHONE,
  MOCK_PASSWORD,
  MOCK_SESSION_TOKEN,
  resetAccountMocks,
} from './account.mocks'
import {
  changePassword,
  createAddress,
  deleteAddress,
  getMe,
  listAddresses,
  login,
  logout,
  myOrder,
  myOrders,
  register,
  reorder,
  resetPassword,
  updateAddress,
  updateMe,
} from './account.api'

const server = mockApi()
const T = MOCK_SESSION_TOKEN

beforeEach(() => {
  resetAccountMocks()
  server.use(...accountHandlers)
})

describe('auth', () => {
  it('sign in answers a session; a wrong password is invalid_credentials', async () => {
    expect(await login(ctx, MOCK_ACCOUNT_PHONE, MOCK_PASSWORD)).toMatchObject({
      ok: true,
      data: { token: T, customer: { name: expect.any(String) } },
    })
    expect(await login(ctx, MOCK_ACCOUNT_PHONE, 'nope1234')).toMatchObject({
      ok: false,
      status: 401,
      code: 'invalid_credentials',
    })
  })

  it('register and reset take the phone proof', async () => {
    expect(
      await register(ctx, { verification_token: 'proof-+201000000008', name: 'سارة', password: 'abc12345' }),
    ).toMatchObject({ ok: true, status: 201 })
    expect(
      await register(ctx, {
        verification_token: `proof-+20${MOCK_ACCOUNT_PHONE.slice(1)}`,
        name: 'x',
        password: 'abc12345',
      }),
    ).toMatchObject({ ok: false, status: 409, code: 'account_exists' })
    expect(await resetPassword(ctx, `proof-+20${MOCK_ACCOUNT_PHONE.slice(1)}`, 'abc12345')).toMatchObject({ ok: true })
    expect(await resetPassword(ctx, 'proof-+201000000008', 'abc12345')).toMatchObject({
      ok: false,
      status: 404,
      code: 'account_not_found',
    })
  })

  it('sends the session as a Bearer token, with the store', async () => {
    let headers: Headers | undefined
    server.use(
      http.get(`${API}/storefront/me`, ({ request }) => {
        headers = request.headers
        return undefined
      }),
    )
    await getMe(ctx, T)
    expect(headers?.get('authorization')).toBe(`Bearer ${T}`)
    expect(headers?.get('x-store')).toBe('demo')
    expect(headers?.get('x-device-id')).toBe('device-0123456789abcdef')
  })

  it('a wrong or old token is 401 unauthenticated everywhere', async () => {
    expect(await getMe(ctx, 'old')).toMatchObject({ ok: false, status: 401, code: 'unauthenticated' })
    expect(await myOrders(ctx, 'old', 1)).toMatchObject({ ok: false, status: 401 })
    expect(await listAddresses(ctx, 'old')).toMatchObject({ ok: false, status: 401 })
  })

  it('change password: a wrong current one is 422; sign out answers null', async () => {
    expect(await changePassword(ctx, T, 'wrong123', 'new12345')).toMatchObject({ ok: false, status: 422 })
    expect(await changePassword(ctx, T, MOCK_PASSWORD, 'new12345')).toMatchObject({ ok: true, data: null })
    expect(await logout(ctx, T)).toMatchObject({ ok: true, data: null })
  })
})

describe('me', () => {
  it('reads and updates the profile', async () => {
    expect(await getMe(ctx, T)).toMatchObject({ ok: true, data: { phone: '+201001234567' } })
    expect(await updateMe(ctx, T, { name: 'منى علي', marketing_consent: true })).toMatchObject({
      ok: true,
      data: { name: 'منى علي', marketing_consent: true },
    })
  })

  it('my orders come in pages with their meta', async () => {
    const first = await myOrders(ctx, T, 1)
    expect(first).toMatchObject({ ok: true, meta: { current_page: 1, last_page: 2 } })
    if (first.ok) expect(first.data.length).toBe(10)
    const second = await myOrders(ctx, T, 2)
    expect(second).toMatchObject({ ok: true, meta: { current_page: 2 } })
  })

  it("one of my orders by number; someone else's is 404", async () => {
    expect(await myOrder(ctx, T, 10482)).toMatchObject({ ok: true, data: { number: 10482 } })
    expect(await myOrder(ctx, T, 1)).toMatchObject({ ok: false, status: 404 })
    expect(await myOrder(ctx, 'old', 10482)).toMatchObject({ ok: false, status: 401 })
  })

  it('order again: what can still be bought, and what cannot', async () => {
    const result = await reorder(ctx, T, 10482)
    expect(result).toMatchObject({
      ok: true,
      data: {
        items: [expect.objectContaining({ product_id: expect.any(String) })],
        unavailable: [expect.objectContaining({ name: expect.any(String) })],
      },
    })
    expect(await reorder(ctx, T, 1)).toMatchObject({ ok: false, status: 404 })
  })
})

describe('addresses', () => {
  it('add, edit (a new id), make default, remove', async () => {
    const listed = await listAddresses(ctx, T)
    expect(listed).toMatchObject({ ok: true })
    const before = listed.ok ? listed.data : []
    expect(before.filter((a) => a.is_default)).toHaveLength(1)

    const added = await createAddress(ctx, T, { label: 'الشغل', city: 'الجيزة', street: 'شارع 9', region: 'EG-GZ' })
    expect(added).toMatchObject({ ok: true, status: 201, data: { is_default: false } })
    const id = added.ok ? added.data.id : ''

    const edited = await updateAddress(ctx, T, id, { street: 'شارع 10' })
    expect(edited).toMatchObject({ ok: true, data: { street: 'شارع 10' } })
    const newId = edited.ok ? edited.data.id : ''
    expect(newId).not.toBe(id)

    expect(await updateAddress(ctx, T, newId, { is_default: true })).toMatchObject({
      ok: true,
      data: { id: newId, is_default: true },
    })
    const after = await listAddresses(ctx, T)
    expect(after.ok && after.data.filter((a) => a.is_default).map((a) => a.id)).toEqual([newId])

    expect(await deleteAddress(ctx, T, before[0]!.id)).toMatchObject({ ok: true, data: null })
    expect(await deleteAddress(ctx, T, 'nope')).toMatchObject({ ok: false, status: 404 })
  })

  it('unsetting the only default is refused', async () => {
    const listed = await listAddresses(ctx, T)
    const def = listed.ok ? listed.data.find((a) => a.is_default)! : null
    expect(await updateAddress(ctx, T, def!.id, { is_default: false })).toMatchObject({
      ok: false,
      status: 422,
      errors: { address_default_required: [expect.any(String)] },
    })
  })
})

describe('the server answers what it answers', () => {
  it('a 5xx is a failure with its status', async () => {
    server.use(
      http.get(`${API}/storefront/me/addresses`, () =>
        HttpResponse.json(
          { success: false, message: 'x', data: null, errors: null, code: 'server_error' },
          { status: 500 },
        ),
      ),
    )
    expect(await listAddresses(ctx, T)).toMatchObject({ ok: false, status: 500 })
  })
})

describe('the code says whether the number has an account', () => {
  it('the demo shopper has one; a new number does not', async () => {
    server.use(...checkoutHandlers)
    expect(await verifyOtp(ctx, MOCK_ACCOUNT_PHONE, MOCK_OTP_CODE)).toMatchObject({
      ok: true,
      data: { has_account: true },
    })
    expect(await verifyOtp(ctx, MOCK_NEW_PHONE, MOCK_OTP_CODE)).toMatchObject({
      ok: true,
      data: { has_account: false },
    })
  })
})
