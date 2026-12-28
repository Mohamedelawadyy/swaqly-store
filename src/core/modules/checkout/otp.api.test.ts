import { describe, expect, it } from 'vitest'
import { API, ctx, http, HttpResponse, mockApi } from '@/core/test/api'
import { checkoutHandlers } from './checkout.mocks'
import { requestOtp, verifyOtp } from './otp.api'

const server = mockApi()

describe('requestOtp', () => {
  it('posts the phone and reads the countdown', async () => {
    let sent: unknown
    server.use(
      http.post(`${API}/storefront/otp/request`, async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json({ success: true, data: { expires_in: 300, resend_in: 60 } })
      }),
    )
    expect(await requestOtp(ctx, '01000000009')).toEqual({ ok: true, status: 200, data: { expires_in: 300, resend_in: 60 } })
    expect(sent).toEqual({ phone: '01000000009', website: '' })
  })
})

describe('verifyOtp', () => {
  it('the right code is the proof', async () => {
    server.use(...checkoutHandlers)
    expect(await verifyOtp(ctx, '01000000009', '123456')).toMatchObject({
      ok: true,
      data: { verification_token: expect.any(String), phone: '+201000000009' },
    })
  })

  it('a wrong code says how many tries are left', async () => {
    server.use(...checkoutHandlers)
    const result = await verifyOtp(ctx, '01000000009', '000000')
    expect(result).toMatchObject({ ok: false, status: 422, code: 'otp_invalid', errors: { attempts_left: 2 } })
  })
})
