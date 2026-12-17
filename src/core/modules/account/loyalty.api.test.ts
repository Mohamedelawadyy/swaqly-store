import { beforeEach, describe, expect, it } from 'vitest'
import { ctx, mockApi } from '@/core/test/api'
import { MOCK_SESSION_TOKEN } from './account.mocks'
import { creditStatement, getLoyalty, pointsStatement, redeemPoints } from './loyalty.api'
import { resetRewardsMocks, rewardsHandlers } from './rewards.mocks'

const server = mockApi()
const T = MOCK_SESSION_TOKEN

beforeEach(() => {
  resetRewardsMocks()
  server.use(...rewardsHandlers)
})

describe('loyalty', () => {
  it('the rewards summary: credit, points and the friend code', async () => {
    const result = await getLoyalty(ctx, T)
    expect(result).toMatchObject({
      ok: true,
      data: {
        credit: { balance_amount: 24000 },
        points: { enabled: true, balance: 1260, worth_amount: 12600, min_redeem_points: 100, can_redeem: true },
        referral: { enabled: true, code: 'K7MNP2QR', invited_count: 3, rewarded_count: 2 },
      },
    })
    expect(await getLoyalty(ctx, 'old')).toMatchObject({ ok: false, status: 401, code: 'unauthenticated' })
  })

  it('redeeming moves points into credit; below the minimum or above the balance is points_insufficient', async () => {
    expect(await redeemPoints(ctx, T, 1000)).toMatchObject({
      ok: true,
      data: { credit_added_amount: 10000, credit: { balance_amount: 34000 }, points: { balance: 260 } },
    })
    expect(await redeemPoints(ctx, T, 50)).toMatchObject({ ok: false, status: 422, code: 'points_insufficient', errors: { min_redeem_points: 100 } })
    expect(await redeemPoints(ctx, T, 5000)).toMatchObject({ ok: false, status: 422, code: 'points_insufficient' })
    const latest = await pointsStatement(ctx, T, 1)
    expect(latest.ok && latest.data[0]).toMatchObject({ points: -1000, reason: 'redeemed', balance_after: 260 })
  })

  it('statements come a page at a time, newest first', async () => {
    const points = await pointsStatement(ctx, T, 1)
    expect(points).toMatchObject({ ok: true, meta: { current_page: 1, per_page: 20, total: 25, last_page: 2 } })
    expect(points.ok && points.data).toHaveLength(20)
    const second = await pointsStatement(ctx, T, 2)
    expect(second.ok && second.data).toHaveLength(5)
    const credit = await creditStatement(ctx, T, 1)
    expect(credit).toMatchObject({ ok: true, meta: { total: 3 } })
    expect(credit.ok && credit.data[0]).toMatchObject({ amount: expect.any(Number), reason_label: expect.any(String) })
  })
})
