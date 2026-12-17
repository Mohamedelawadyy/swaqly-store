import { beforeEach, describe, expect, it } from 'vitest'
import { API, ctx, mockApi } from '@/core/test/api'
import { MOCK_SESSION_TOKEN } from '@/core/modules/account/mock-session'
import { MOCK_SHIRT, resetRewardsMocks, rewardsHandlers } from '@/core/modules/account/rewards.mocks'
import { pagesHandlers } from '@/core/modules/pages/pages.mocks'
import { createReview, markHelpful, productReviews, reportReview, reviewable, type ReviewQuery } from './reviews.api'
import { ACCOUNT_TRACKING, GUEST_TRACKING, MOCK_PRODUCT_REVIEWS, MOCK_RATING, resetReviewMocks, reviewHandlers } from './reviews.mocks'

const server = mockApi()
const SLUG = 'white-cotton-shirt'
const q = (over: Partial<ReviewQuery> = {}): ReviewQuery => ({ page: 1, sort: 'newest', rating: null, withPhotos: false, verified: false, ...over })

beforeEach(() => {
  resetRewardsMocks()
  resetReviewMocks()
  server.use(...reviewHandlers, ...rewardsHandlers, ...pagesHandlers)
})

describe('review mocks', () => {
  it('23 reviews whose numbers make the rating', () => {
    expect(MOCK_PRODUCT_REVIEWS).toHaveLength(23)
    expect(MOCK_RATING).toEqual({ average: 4.3, count: 23, breakdown: { 1: 1, 2: 1, 3: 2, 4: 5, 5: 14 } })
    expect(MOCK_PRODUCT_REVIEWS.filter((r) => r.photos.length > 0)).toHaveLength(7)
    expect(MOCK_PRODUCT_REVIEWS.some((r) => r.photos.length === 6)).toBe(true)
    expect(MOCK_PRODUCT_REVIEWS.filter((r) => r.from_store)).toHaveLength(2)
    expect(MOCK_PRODUCT_REVIEWS.filter((r) => r.reply)).toHaveLength(4)
    expect(MOCK_PRODUCT_REVIEWS.filter((r) => r.edited)).toHaveLength(2)
  })

  it('pages of 10 with last_page 3, and the rating in meta', async () => {
    const third = await productReviews(ctx, SLUG, q({ page: 3 }), null)
    expect(third).toMatchObject({ ok: true, meta: { current_page: 3, last_page: 3, total: 23, rating: MOCK_RATING } })
    expect(third.ok && third.data).toHaveLength(3)
  })

  it('filters by rating, photos and verified', async () => {
    const five = await productReviews(ctx, SLUG, q({ rating: 5 }), null)
    expect(five).toMatchObject({ meta: { total: 14 } })
    const photos = await productReviews(ctx, SLUG, q({ withPhotos: true }), null)
    expect(photos.ok && photos.data.every((r) => r.photos.length > 0)).toBe(true)
    const verified = await productReviews(ctx, SLUG, q({ verified: true }), null)
    expect(verified.ok && verified.data.every((r) => r.verified_purchase)).toBe(true)
  })

  it('sorts helpful and lowest', async () => {
    const helpful = await productReviews(ctx, SLUG, q({ sort: 'helpful' }), null)
    const counts = helpful.ok ? helpful.data.map((r) => r.helpful_count) : []
    expect(counts).toEqual([...counts].sort((a, b) => b - a))
    const lowest = await productReviews(ctx, SLUG, q({ sort: 'lowest' }), null)
    expect(lowest.ok && lowest.data[0]!.rating).toBe(1)
  })

  it('another product has none, with a zero rating', async () => {
    expect(await productReviews(ctx, 'basic-t-shirt', q(), null)).toMatchObject({ ok: true, data: [], meta: { total: 0, rating: { count: 0 } } })
  })

  it('helpful toggles the count once per visitor', async () => {
    const id = MOCK_PRODUCT_REVIEWS[0]!.id
    const base = MOCK_PRODUCT_REVIEWS[0]!.helpful_count
    expect(await markHelpful(ctx, id, null, true)).toMatchObject({ ok: true, data: { helpful_count: base + 1, helpful_by_me: true } })
    expect(await markHelpful(ctx, id, null, true)).toMatchObject({ data: { helpful_count: base + 1 } })
    expect(await markHelpful(ctx, id, null, false)).toMatchObject({ data: { helpful_count: base, helpful_by_me: false } })
    const list = await productReviews(ctx, SLUG, q(), null)
    expect(list.ok && list.data[0]!.helpful_count).toBe(base)
  })

  it('review_own for the demo session, 404 for a review taken down', async () => {
    expect(await markHelpful(ctx, 'rv-own', MOCK_SESSION_TOKEN, true)).toMatchObject({ ok: false, status: 422, code: 'review_own' })
    expect(await reportReview(ctx, 'rv-own', 'spam', null, MOCK_SESSION_TOKEN)).toMatchObject({ status: 422, code: 'review_own' })
    expect(await markHelpful(ctx, 'rv-own', null, true)).toMatchObject({ ok: true })
    expect(await markHelpful(ctx, 'rv-gone', null, true)).toMatchObject({ ok: false, status: 404 })
    expect(await reportReview(ctx, 'rv-gone', 'spam', null, null)).toMatchObject({ status: 404 })
    expect(await reportReview(ctx, MOCK_PRODUCT_REVIEWS[1]!.id, 'fake', 'x', null)).toMatchObject({ ok: true })
  })

  it('reviewable by tracking_token for demo-token: only that order, and it can write', async () => {
    const guest = { kind: 'guest', trackingToken: GUEST_TRACKING } as const
    const rows = await reviewable(ctx, guest, 'all', 1, 50)
    expect(rows.ok && rows.data.items.map((i) => i.product.id)).toEqual([MOCK_SHIRT])
    expect(await createReview(ctx, guest, { product_id: MOCK_SHIRT, rating: 4 })).toMatchObject({ ok: true, status: 201 })
  })

  it('sign-in-required for acct-token, identity-required for nothing', async () => {
    expect(await reviewable(ctx, { kind: 'guest', trackingToken: ACCOUNT_TRACKING }, 'all', 1)).toMatchObject({ status: 401, code: 'review_sign_in_required' })
    expect(await reviewable(ctx, { kind: 'guest', trackingToken: 'nope' }, 'all', 1)).toMatchObject({ status: 401, code: 'review_identity_required' })
  })

  it('render rating equals MOCK_RATING', async () => {
    const res = await fetch(`${API}/storefront/render?path=/products/white-cotton-shirt`)
    const body = (await res.json()) as { data: { entity: { rating: unknown } } }
    expect(body.data.entity.rating).toEqual(MOCK_RATING)
  })
})
