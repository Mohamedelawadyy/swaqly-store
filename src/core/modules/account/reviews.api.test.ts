import { beforeEach, describe, expect, it } from 'vitest'
import { API, ctx, http, mockApi } from '@/core/test/api'
import { MOCK_SESSION_TOKEN } from './account.mocks'
import { createReview, deleteReview, reviewable, updateReview, uploadReviewPhoto } from './reviews.api'
import { MOCK_MUG, MOCK_SHIRT, resetRewardsMocks, rewardsHandlers } from './rewards.mocks'

const server = mockApi()
const T = MOCK_SESSION_TOKEN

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
})
