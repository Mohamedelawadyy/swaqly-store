import { fireEvent, render as draw, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MOCK_SESSION_TOKEN } from '@/core/modules/account/account.mocks'
import { resetRewardsMocks, rewardsHandlers } from '@/core/modules/account/rewards.mocks'
import { API, ctx, http, HttpResponse, mockApi } from '@/core/test/api'
import { formatMoney } from '@/core/shared/money'
import { accountCopy } from './copy'
import { InviteSection } from './invite-section'

const server = mockApi()
const copy = accountCopy('ar')
const egp = (minor: number) => formatMoney(minor, 'EGP', 'ar')
const num = (n: number) => new Intl.NumberFormat('ar').format(n)
const fill = (template: string, values: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k]))
const flat = (t: string) => t.replace(/\s+/g, ' ')
const LINK = `${location.origin}/?ref=K7MNP2QR`

const section = () => {
  const onExpired = vi.fn()
  draw(<InviteSection ctx={ctx} token={MOCK_SESSION_TOKEN} locale="ar" copy={copy} country="EG" onExpired={onExpired} onCustomer={() => {}} />)
  return onExpired
}

beforeEach(() => {
  resetRewardsMocks()
  server.use(...rewardsHandlers)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('invite a friend', () => {
  it('what each one gets, the code, the link and how it went', async () => {
    section()
    expect(await screen.findByRole('heading', { level: 2 })).toHaveTextContent(flat(fill(copy.inviteTitle, { friend: egp(5000), reward: egp(5000) })))
    expect(screen.getByText(flat(fill(copy.inviteMin, { amount: egp(10000) })))).toBeInTheDocument()
    expect(screen.getByText('K7MNP2QR')).toBeInTheDocument()
    expect(screen.getByLabelText(copy.inviteLink)).toHaveValue(LINK)
    expect(screen.getByText(flat(fill(copy.inviteStats, { invited: num(3), rewarded: num(2), earned: egp(10000) })))).toBeInTheDocument()
  })

  it('copying the link says so; sharing shows only where the browser can share', async () => {
    const writeText = vi.fn(() => Promise.resolve())
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    section()
    fireEvent.click(await screen.findByRole('button', { name: copy.copyLink }))
    expect(writeText).toHaveBeenCalledWith(LINK)
    expect(await screen.findByText(copy.copied)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: copy.share })).toBeNull()
  })

  it('sharing hands the link to the phone', async () => {
    const share = vi.fn(() => Promise.resolve())
    vi.stubGlobal('navigator', { ...navigator, share })
    section()
    fireEvent.click(await screen.findByRole('button', { name: copy.share }))
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: LINK }))
  })

  it('a store with invites off says so', async () => {
    server.use(
      http.get(`${API}/storefront/me/loyalty`, () =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          errors: null,
          code: null,
          data: {
            credit: { balance_amount: 0, currency: 'EGP' },
            points: { enabled: false, balance: 0, worth_amount: 0, point_value_amount: 0, min_redeem_points: 0, can_redeem: false, expiry_status: 'disabled', expires_at: null },
            referral: { enabled: false, code: null, friend_discount_amount: 0, reward_amount: 0, min_order_amount: 0, invited_count: 0, rewarded_count: 0, earned_amount: 0 },
          },
        }),
      ),
    )
    section()
    expect(await screen.findByText(copy.inviteOff)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: copy.copyLink })).toBeNull()
  })

  it('401 ends the session', async () => {
    server.use(http.get(`${API}/storefront/me/loyalty`, () => HttpResponse.json({ success: false, message: 'x', data: null, errors: null, code: 'unauthenticated' }, { status: 401 })))
    const onExpired = section()
    await waitFor(() => expect(onExpired).toHaveBeenCalled())
  })
})
