import { fireEvent, render as draw, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MOCK_SESSION_TOKEN } from '@/core/modules/account/account.mocks'
import { resetRewardsMocks, rewardsHandlers } from '@/core/modules/account/rewards.mocks'
import { API, ctx, http, HttpResponse, mockApi } from '@/core/test/api'
import { formatMoney } from '@/core/shared/money'
import { accountCopy } from './copy'
import { RewardsSection } from './rewards-section'

const server = mockApi()
const copy = accountCopy('ar')
const egp = (minor: number) => formatMoney(minor, 'EGP', 'ar')
const num = (n: number) => new Intl.NumberFormat('ar').format(n)
const fill = (template: string, values: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k]))
let redeems = 0
/** Money keeps its no-break space: compare the text as it is. */
const raw = { normalizer: (t: string) => t }
const flat = (t: string) => t.replace(/\s+/g, ' ')

const section = () => {
  const onExpired = vi.fn()
  draw(<RewardsSection ctx={ctx} token={MOCK_SESSION_TOKEN} locale="ar" copy={copy} country="EG" onExpired={onExpired} onCustomer={() => {}} />)
  return onExpired
}
const amount = () => screen.getByLabelText(fill(copy.redeemLabel, { min: num(100) }))
const redeemButton = () => screen.getByRole('button', { name: new RegExp(fill(copy.redeemButton, { amount: '' }).trim()) })
const statement = () => screen.getByRole('list', { name: copy.statement })

beforeEach(() => {
  resetRewardsMocks()
  redeems = 0
  server.use(
    http.post(`${API}/storefront/me/points/redeem`, () => {
      redeems += 1
      return undefined
    }),
    ...rewardsHandlers,
  )
})

describe('rewards', () => {
  it('credit, points with their worth and when they lapse, and the whole balance ready to turn into credit', async () => {
    section()
    expect(await screen.findByText(egp(24000), raw)).toBeInTheDocument()
    expect(screen.getByText(num(1260))).toBeInTheDocument()
    expect(screen.getByText(fill(copy.pointsWorth, { amount: egp(12600) }), raw)).toBeInTheDocument()
    expect(screen.getByText(new RegExp(fill(copy.pointsExpire, { date: '.+' })))).toBeInTheDocument()
    expect(amount()).toHaveValue('1260')
    expect(redeemButton()).toHaveTextContent(flat(fill(copy.redeemButton, { amount: egp(12600) })))
    fireEvent.change(amount(), { target: { value: '١٠٠٠' } })
    expect(redeemButton()).toHaveTextContent(flat(fill(copy.redeemButton, { amount: egp(10000) })))
  })

  it('turning points into credit: once, then both cards and the statement show it', async () => {
    section()
    await screen.findByText(num(1260))
    fireEvent.change(amount(), { target: { value: '1000' } })
    fireEvent.click(redeemButton())
    fireEvent.click(redeemButton())
    expect(await screen.findByText(fill(copy.redeemDone, { amount: egp(10000) }), raw)).toBeInTheDocument()
    expect(redeems).toBe(1)
    expect(screen.getByText(egp(34000), raw)).toBeInTheDocument()
    expect(screen.getByText(num(260))).toBeInTheDocument()
    await waitFor(() => expect(within(statement()).getAllByRole('listitem')[0]).toHaveTextContent('−' + num(1000)))
  })

  it('too few, too many or not a whole number: said next to the field, nothing sent', async () => {
    section()
    await screen.findByText(num(1260))
    for (const [typed, message] of [
      ['50', fill(copy.redeemTooFew, { min: num(100) })],
      ['5000', fill(copy.redeemTooMany, { balance: num(1260) })],
      ['10.5', copy.redeemWhole],
    ] as const) {
      fireEvent.change(amount(), { target: { value: typed } })
      fireEvent.click(redeemButton())
      expect(screen.getByText(message)).toBeInTheDocument()
      expect(amount()).toHaveAttribute('aria-invalid', 'true')
    }
    expect(redeems).toBe(0)
  })

  it('the server says not enough: its numbers are shown', async () => {
    server.use(
      http.post(`${API}/storefront/me/points/redeem`, () =>
        HttpResponse.json({ success: false, message: 'x', data: null, errors: { balance: 60, min_redeem_points: 100 }, code: 'points_insufficient' }, { status: 422 }),
      ),
    )
    section()
    await screen.findByText(num(1260))
    fireEvent.click(redeemButton())
    expect(await screen.findByText(fill(copy.redeemNeedMore, { min: num(100), balance: num(60) }))).toBeInTheDocument()
  })

  it('the statement: twenty lines, then the rest; the credit tab shows the store\'s note', async () => {
    section()
    await screen.findByText(num(1260))
    await waitFor(() => expect(within(statement()).getAllByRole('listitem')).toHaveLength(20))
    fireEvent.click(screen.getByRole('button', { name: copy.more }))
    await waitFor(() => expect(within(statement()).getAllByRole('listitem')).toHaveLength(25))
    expect(screen.queryByRole('button', { name: copy.more })).toBeNull()
    fireEvent.click(screen.getByRole('tab', { name: copy.creditTab }))
    await waitFor(() => expect(within(statement()).getAllByRole('listitem')).toHaveLength(3))
    expect(within(statement()).getByText('هدية عيد ميلادك')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: copy.creditTab })).toHaveAttribute('aria-selected', 'true')
  })

  it('a store without points: credit only, no form and no points tab', async () => {
    server.use(
      http.get(`${API}/storefront/me/loyalty`, () =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          errors: null,
          code: null,
          data: {
            credit: { balance_amount: 5000, currency: 'EGP' },
            points: { enabled: false, balance: 0, worth_amount: 0, point_value_amount: 0, min_redeem_points: 0, can_redeem: false, expiry_status: 'disabled', expires_at: null },
            referral: { enabled: false, code: null, friend_discount_amount: 0, reward_amount: 0, min_order_amount: 0, invited_count: 0, rewarded_count: 0, earned_amount: 0 },
          },
        }),
      ),
    )
    section()
    expect(await screen.findByText(egp(5000), raw)).toBeInTheDocument()
    expect(screen.queryByText(copy.pointsTitle)).toBeNull()
    expect(screen.queryByRole('tab', { name: copy.pointsTab })).toBeNull()
    expect(screen.queryByRole('button', { name: new RegExp(fill(copy.redeemButton, { amount: '' }).trim()) })).toBeNull()
  })

  it('401 ends the session', async () => {
    server.use(http.get(`${API}/storefront/me/loyalty`, () => HttpResponse.json({ success: false, message: 'x', data: null, errors: null, code: 'unauthenticated' }, { status: 401 })))
    const onExpired = section()
    await waitFor(() => expect(onExpired).toHaveBeenCalled())
  })
})
