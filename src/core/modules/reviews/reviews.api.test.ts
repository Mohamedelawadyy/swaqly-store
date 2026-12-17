import { beforeEach, describe, expect, it } from 'vitest'
import { API, ctx, http, mockApi } from '@/core/test/api'
import { MOCK_SESSION_TOKEN } from '@/core/modules/account/mock-session'
import { MOCK_MUG, MOCK_SHIRT, resetRewardsMocks, rewardsHandlers } from '@/core/modules/account/rewards.mocks'
import {
  createReview,
  deleteReview,
  markHelpful,
  productReviews,
  reportReview,
  reviewable,
  updateReview,
  uploadReviewPhoto,
  type ReviewIdentity,
} from './reviews.api'

const server = mockApi()
const T: ReviewIdentity = { kind: 'account', token: MOCK_SESSION_TOKEN }
const G: ReviewIdentity = { kind: 'guest', trackingToken: 't1' }

beforeEach(() => {
  resetRewardsMocks()
  server.use(...rewardsHandlers)
})

describe('reviews', () => {
  it('what is waiting and what was written, with the store settings and pages', async () => {
    const pending = await reviewable(ctx, T, 'pending', 1)
    expect(pending).toMatchObject({ ok: true, meta: { total: 2 }, data: { settings: { enabled: true, max_photos: 3 } } })
    expect(pending.ok && pending.data.items.map((i) => i.product.id)).toEqual([MOCK_SHIRT, MOCK_MUG])
    const reviewed = await reviewable(ctx, T, 'reviewed', 1)
    expect(reviewed).toMatchObject({ ok: true, meta: { total: 1 }, data: { items: [{ review: { status: 'published', can_edit: true } }] } })
  })

  it('a review moves the product from waiting to written; a second one is review_exists', async () => {
    const made = await createReview(ctx, T, { product_id: MOCK_SHIRT, rating: 5, title: 'حلو' })
    expect(made).toMatchObject({ ok: true, status: 201, data: { rating: 5, status: 'pending', product_id: MOCK_SHIRT } })
    expect(await reviewable(ctx, T, 'pending', 1)).toMatchObject({ meta: { total: 1 } })
    expect(await createReview(ctx, T, { product_id: MOCK_SHIRT, rating: 4 })).toMatchObject({
      ok: false,
      status: 409,
      code: 'review_exists',
      errors: { review_id: made.ok ? made.data.id : '' },
    })
  })

  it('edit replaces the photos with media_ids; delete brings the product back to waiting', async () => {
    const written = await reviewable(ctx, T, 'reviewed', 1)
    const review = written.ok ? written.data.items[0]!.review! : null
    const edited = await updateReview(ctx, T, review!.id, { rating: 3, media_ids: [] })
    expect(edited).toMatchObject({ ok: true, data: { rating: 3, photo_ids: [], edited: true } })
    expect(await deleteReview(ctx, T, review!.id)).toMatchObject({ ok: true })
    expect(await reviewable(ctx, T, 'pending', 1)).toMatchObject({ meta: { total: 3 } })
  })

  it('a photo goes up as multipart, without a JSON content type', async () => {
    let type: string | null = null
    let file: FormDataEntryValue | null = null
    server.use(
      http.post(`${API}/storefront/reviews/media`, async ({ request }) => {
        type = request.headers.get('content-type')
        file = (await request.clone().formData()).get('file')
        return undefined
      }),
    )
    const result = await uploadReviewPhoto(ctx, T, new File(['x'], 'a.jpg', { type: 'image/jpeg' }))
    expect(result).toMatchObject({ ok: true, data: { id: 'media-1', url: expect.any(String) } })
    expect(type).toMatch(/^multipart\/form-data/)
    expect(file).toBeInstanceOf(File)
  })

  describe('who asks', () => {
    type Seen = { url: string; auth: string | null; body: unknown }
    const seen: Seen[] = []
    const capture = () =>
      server.use(
        http.all(`${API}/storefront/reviews*`, async ({ request }) => {
          const type = request.headers.get('content-type') ?? ''
          const body = type.startsWith('multipart')
            ? Object.fromEntries([...(await request.clone().formData()).entries()].map(([k, v]) => [k, typeof v === 'string' ? v : 'file']))
            : type.includes('json')
              ? await request.clone().json()
              : null
          seen.push({ url: request.method + ' ' + request.url.replace(`${API}/storefront`, ''), auth: request.headers.get('authorization'), body })
          return undefined
        }),
      )
    beforeEach(() => {
      seen.length = 0
      capture()
    })

    it('account identity sends Bearer and no tracking_token', async () => {
      await reviewable(ctx, T, 'all', 1, 50)
      await createReview(ctx, T, { product_id: MOCK_SHIRT, rating: 5 })
      await uploadReviewPhoto(ctx, T, new File(['x'], 'a.jpg', { type: 'image/jpeg' }))
      expect(seen.map((s) => s.auth)).toEqual([`Bearer ${MOCK_SESSION_TOKEN}`, `Bearer ${MOCK_SESSION_TOKEN}`, `Bearer ${MOCK_SESSION_TOKEN}`])
      expect(seen[0]!.url).toBe('GET /reviews/reviewable?status=all&page=1&per_page=50')
      expect(seen[1]!.body).not.toHaveProperty('tracking_token')
      expect(seen[2]!.body).not.toHaveProperty('tracking_token')
    })

    it('guest identity puts tracking_token in the query for GET and DELETE', async () => {
      await reviewable(ctx, G, 'all', 1, 50)
      await deleteReview(ctx, G, 'r1')
      expect(seen.map((s) => s.url)).toEqual([
        'GET /reviews/reviewable?status=all&page=1&per_page=50&tracking_token=t1',
        'DELETE /reviews/r1?tracking_token=t1',
      ])
      expect(seen.every((s) => s.auth === null)).toBe(true)
    })

    it('guest identity puts tracking_token in the body for POST and PATCH, and as a form field for the photo', async () => {
      await createReview(ctx, G, { product_id: MOCK_SHIRT, rating: 4 })
      await updateReview(ctx, G, 'r1', { rating: 3 })
      await uploadReviewPhoto(ctx, G, new File(['x'], 'a.jpg', { type: 'image/jpeg' }))
      expect(seen[0]!.body).toMatchObject({ product_id: MOCK_SHIRT, rating: 4, tracking_token: 't1' })
      expect(seen[1]!.body).toEqual({ rating: 3, tracking_token: 't1' })
      expect(seen[2]!.body).toEqual({ file: 'file', tracking_token: 't1' })
    })
  })

  describe("a product's reviews", () => {
    const urls: { url: string; auth: string | null; body: unknown }[] = []
    beforeEach(() => {
      urls.length = 0
      server.use(
        http.all(`${API}/storefront/*`, async ({ request }) => {
          const body = request.headers.get('content-type')?.includes('json') ? await request.clone().json() : null
          urls.push({ url: request.method + ' ' + request.url.replace(`${API}/storefront`, ''), auth: request.headers.get('authorization'), body })
          const data = request.url.includes('/helpful') ? { helpful_count: 4, helpful_by_me: request.method === 'POST' } : request.url.includes('/report') ? null : []
          return Response.json({ success: true, message: 'ok', data, errors: null, code: null, meta: { current_page: 2, per_page: 10, total: 23, last_page: 3, rating: null } })
        }),
      )
    })

    it('productReviews builds the query, with Bearer only when given', async () => {
      const r = await productReviews(ctx, 'white-cotton-shirt', { page: 2, sort: 'helpful', rating: 5, withPhotos: true, verified: false }, null)
      await productReviews(ctx, 'white-cotton-shirt', { page: 1, sort: 'newest', rating: null, withPhotos: false, verified: true }, 'tok')
      expect(r).toMatchObject({ ok: true, data: [], meta: { last_page: 3 } })
      expect(urls[0]).toMatchObject({ url: 'GET /products/white-cotton-shirt/reviews?page=2&per_page=10&sort=helpful&rating=5&with_photos=1', auth: null })
      expect(urls[1]).toMatchObject({ url: 'GET /products/white-cotton-shirt/reviews?page=1&per_page=10&sort=newest&verified=1', auth: 'Bearer tok' })
    })

    it('markHelpful POSTs when on and DELETEs when off', async () => {
      expect(await markHelpful(ctx, 'rv1', null, true)).toMatchObject({ ok: true, data: { helpful_count: 4, helpful_by_me: true } })
      expect(await markHelpful(ctx, 'rv1', 'tok', false)).toMatchObject({ ok: true, data: { helpful_by_me: false } })
      expect(urls.map((u) => u.url)).toEqual(['POST /reviews/rv1/helpful', 'DELETE /reviews/rv1/helpful'])
      expect(urls[1]!.auth).toBe('Bearer tok')
    })

    it('reportReview sends reason and note', async () => {
      expect(await reportReview(ctx, 'rv1', 'fake', 'مش حقيقي', null)).toMatchObject({ ok: true })
      expect(urls[0]).toMatchObject({ url: 'POST /reviews/rv1/report', body: { reason: 'fake', note: 'مش حقيقي' } })
    })
  })
})
