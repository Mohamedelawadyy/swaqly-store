import { act, fireEvent, render as draw, screen, waitFor, within } from '@testing-library/react'
import { File as NodeFile } from 'node:buffer'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MOCK_SESSION_TOKEN } from '@/core/modules/account/account.mocks'
import { MOCK_MUG, MOCK_SHAWL, MOCK_SHIRT, resetRewardsMocks, rewardsHandlers } from '@/core/modules/account/rewards.mocks'
import { API, ctx, http, HttpResponse, mockApi } from '@/core/test/api'
import { accountCopy } from './copy'
import { ReviewForm } from './review-form'
import type { ReviewTarget } from './sections'

const server = mockApi()
const copy = accountCopy('ar')
const num = (n: number) => new Intl.NumberFormat('ar').format(n)
const fill = (template: string, values: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k]))
const REVIEWS = `${API}/storefront/reviews`
let sent: { method: string; url: string; body: Record<string, unknown> }[] = []
let uploads = 0

const form = (target: ReviewTarget) => {
  const onExpired = vi.fn()
  draw(<ReviewForm ctx={ctx} token={MOCK_SESSION_TOKEN} locale="ar" copy={copy} country="EG" onExpired={onExpired} onCustomer={() => {}} target={target} />)
  return onExpired
}
const write = (productId = MOCK_SHIRT) => form({ kind: 'write', productId })
const star = (n: 1 | 2 | 3 | 4 | 5) => screen.getByRole('radio', { name: copy[`rating${n}`] })
const submit = () => screen.getByRole('button', { name: new RegExp(`${copy.sendReview}|${copy.saveReview}|${copy.sending}`) })
const picker = () => screen.getByLabelText(copy.addPhoto) as HTMLInputElement
const jpeg = (name = 'a.jpg', bytes = 10) => new NodeFile(['x'.repeat(bytes)], name, { type: 'image/jpeg' })
const listed = (data: unknown, meta: Record<string, number>) => HttpResponse.json({ success: true, message: 'ok', data, errors: null, code: null, meta })
const fail = (status: number, code: string, message: string, errors: unknown = null) =>
  HttpResponse.json({ success: false, message, data: null, errors, code }, { status })

/*
 * jsdom swaps in its own FormData and File, which Node's fetch cannot send: the photo upload would fail here only.
 * Node's own (FormData taken from a Response, the one place it is reachable) make the request a browser would.
 */
beforeAll(async () => {
  const nodeForm = await new Response(new URLSearchParams('a=1')).formData()
  vi.stubGlobal('FormData', nodeForm.constructor)
  vi.stubGlobal('File', NodeFile)
})

beforeEach(() => {
  resetRewardsMocks()
  sent = []
  uploads = 0
  server.use(
    http.all(`${REVIEWS}/:rest*`, async ({ request }) => {
      if (request.method === 'GET') return undefined
      if (request.url.endsWith('/media')) {
        uploads += 1
        return undefined
      }
      sent.push({ method: request.method, url: request.url, body: (await request.clone().json().catch(() => ({}))) as Record<string, unknown> })
      return undefined
    }),
    ...rewardsHandlers,
  )
})

describe('writing a review', () => {
  it('opened by its address: finds the product, says what was bought, and what happens after sending', async () => {
    write()
    expect(await screen.findByText('قميص قطن أبيض')).toBeInTheDocument()
    expect(screen.getByText(fill(copy.bought, { options: 'المقاس: S' }))).toBeInTheDocument()
    expect(screen.getByText(copy.approvalNote)).toBeInTheDocument()
    expect(screen.getByText(fill(copy.editDaysNote, { n: num(30) }))).toBeInTheDocument()
    expect(screen.getByText(fill(copy.rewardNote, { n: num(20) }))).toBeInTheDocument()
    expect(screen.getByText(fill(copy.counter, { n: num(0), max: num(150) }))).toBeInTheDocument()
  })

  it('the stars are the one thing asked: nothing is sent without them', async () => {
    write()
    await screen.findByText('قميص قطن أبيض')
    fireEvent.click(submit())
    expect(await screen.findByText(copy.ratingRequired)).toBeInTheDocument()
    expect(sent).toEqual([])
  })

  it('stars, a title, the text and a photo: sent once, then thanks and the next product to rate', async () => {
    write()
    await screen.findByText('قميص قطن أبيض')
    fireEvent.click(star(4))
    expect(screen.getByText(copy.rating4, { selector: '.plt-review__picked' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(new RegExp(copy.reviewTitle)), { target: { value: 'قماشة حلوة' } })
    expect(screen.getByText(fill(copy.counter, { n: num(10), max: num(150) }))).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(new RegExp(copy.reviewBody)), { target: { value: 'المقاس مظبوط واللون زي الصورة' } })
    fireEvent.change(picker(), { target: { files: [jpeg()] } })
    expect(await screen.findByRole('img', { name: fill(copy.photoAlt, { n: num(1) }) })).toBeInTheDocument()
    fireEvent.click(submit())
    fireEvent.click(submit())
    expect(await screen.findByText(copy.donePending)).toBeInTheDocument()
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({
      method: 'POST',
      body: { product_id: MOCK_SHIRT, rating: 4, title: 'قماشة حلوة', body: 'المقاس مظبوط واللون زي الصورة', media_ids: ['media-1'] },
    })
    expect(await screen.findByRole('link', { name: copy.nextReview })).toHaveAttribute('href', `/account/reviews/write/${MOCK_MUG}`)
  })

  it('no sending while a photo is still on its way', async () => {
    let release: () => void = () => {}
    server.use(
      http.post(`${REVIEWS}/media`, async () => {
        await new Promise<void>((done) => (release = done))
        return HttpResponse.json({ success: true, message: 'ok', data: { id: 'media-slow', url: 'https://cdn.invalid/slow.jpg' }, errors: null, code: null }, { status: 201 })
      }),
    )
    write()
    await screen.findByText('قميص قطن أبيض')
    fireEvent.click(star(5))
    fireEvent.change(picker(), { target: { files: [jpeg()] } })
    expect(await screen.findByText(copy.uploading)).toBeInTheDocument()
    expect(submit()).toBeDisabled()
    await act(async () => release())
    await waitFor(() => expect(submit()).toBeEnabled())
    fireEvent.click(submit())
    await screen.findByText(copy.donePending)
    expect(sent[0]!.body).toMatchObject({ media_ids: ['media-slow'] })
  })

  it('a photo too big or of the wrong kind is refused before it is sent', async () => {
    write()
    await screen.findByText('قميص قطن أبيض')
    fireEvent.change(picker(), { target: { files: [new NodeFile(['x'], 'doc.pdf', { type: 'application/pdf' })] } })
    expect(await screen.findByText(fill(copy.photoBad, { name: 'doc.pdf', n: num(4) }))).toBeInTheDocument()
    fireEvent.change(picker(), { target: { files: [jpeg('big.jpg', 4096 * 1024 + 1)] } })
    expect(await screen.findByText(fill(copy.photoBad, { name: 'big.jpg', n: num(4) }))).toBeInTheDocument()
    expect(uploads).toBe(0)
  })

  it('already reviewed: says so and opens the review to edit', async () => {
    server.use(http.post(REVIEWS, () => fail(409, 'review_exists', 'x', { review_id: 'review-shawl' })))
    write()
    await screen.findByText('قميص قطن أبيض')
    fireEvent.click(star(3))
    fireEvent.click(submit())
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(copy.reviewExists)
    expect(within(alert).getByRole('link', { name: copy.editReview })).toHaveAttribute('href', '/account/reviews/edit/review-shawl')
  })

  it('a product not waiting for a review: says so, with the way back', async () => {
    write(MOCK_SHAWL)
    expect(await screen.findByText(copy.notPending)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: copy.backToReviews })).toHaveAttribute('href', '/account/reviews')
  })

  it('the session ended while sending: handed back', async () => {
    server.use(http.post(REVIEWS, () => fail(401, 'unauthenticated', 'x')))
    const onExpired = write()
    await screen.findByText('قميص قطن أبيض')
    fireEvent.click(star(3))
    fireEvent.click(submit())
    await waitFor(() => expect(onExpired).toHaveBeenCalled())
  })
})

describe('editing a review', () => {
  const withPhotos = () =>
    server.use(
      http.get(`${REVIEWS}/reviewable`, ({ request }) => {
        const url = new URL(request.url)
        const reviewed = url.searchParams.get('status') === 'reviewed'
        const settings = { enabled: true, verified_only: true, requires_approval: true, max_photos: 3, photo_max_kb: 4096, max_body_chars: 2000, edit_days: 30, reward_points: 20 }
        const item = {
          product: { id: MOCK_SHAWL, slug: 'shawl', name: 'شال صوف مطرّز', image: null },
          options: {},
          review: {
            id: 'review-shawl', product_id: MOCK_SHAWL, rating: 5, title: 'جودة ممتازة', body: null, status: 'published', points_awarded: 20,
            can_edit: true, editable_until: '2099-01-01T00:00:00Z', photo_ids: ['old-a', 'old-b'], photos: ['https://cdn.invalid/a.jpg', 'https://cdn.invalid/b.jpg'],
            options: {}, author_name: 'منى س.', verified_purchase: true, from_store: false, helpful_count: 0, helpful_by_me: false, reply: null, edited: false, created_at: '2026-12-01T10:00:00Z',
          },
        }
        return listed({ settings, items: reviewed ? [item] : [] }, { current_page: 1, last_page: 1, per_page: 50, total: reviewed ? 1 : 0 })
      }),
    )

  it('opens with what was written; only what changed is sent', async () => {
    form({ kind: 'edit', reviewId: 'review-shawl' })
    expect(await screen.findByText('شال صوف مطرّز')).toBeInTheDocument()
    expect(star(5)).toBeChecked()
    expect(screen.getByLabelText(new RegExp(copy.reviewTitle))).toHaveValue('جودة ممتازة')
    fireEvent.click(star(4))
    fireEvent.click(submit())
    expect(await screen.findByText(copy.donePending)).toBeInTheDocument()
    expect(sent).toEqual([expect.objectContaining({ method: 'PATCH', body: { rating: 4 } })])
    expect(sent[0]!.url).toMatch(/\/reviews\/review-shawl$/)
  })

  it('photos kept stay in their order, the new one goes last', async () => {
    withPhotos()
    form({ kind: 'edit', reviewId: 'review-shawl' })
    await screen.findByText('شال صوف مطرّز')
    const first = screen.getByRole('img', { name: fill(copy.photoAlt, { n: num(1) }) })
    fireEvent.click(within(first.closest('li')!).getByRole('button', { name: copy.removePhoto }))
    fireEvent.change(picker(), { target: { files: [jpeg()] } })
    await screen.findByRole('img', { name: fill(copy.photoAlt, { n: num(2) }) })
    await waitFor(() => expect(submit()).toBeEnabled())
    fireEvent.click(submit())
    await screen.findByText(copy.donePending)
    expect(sent[0]!.body).toEqual({ media_ids: ['old-b', 'media-1'] })
  })

  it('past its edit window: says so, no form', async () => {
    server.use(
      http.get(`${REVIEWS}/reviewable`, () =>
        listed(
          {
            settings: { enabled: true, verified_only: true, requires_approval: true, max_photos: 3, photo_max_kb: 4096, max_body_chars: 2000, edit_days: 30, reward_points: 20 },
            items: [{ product: { id: MOCK_SHAWL, slug: 's', name: 'شال صوف مطرّز', image: null }, options: {}, review: { id: 'review-shawl', product_id: MOCK_SHAWL, rating: 5, title: null, body: null, status: 'published', points_awarded: 0, can_edit: false, editable_until: null, photo_ids: [], photos: [], options: {}, author_name: 'م', verified_purchase: true, from_store: false, helpful_count: 0, helpful_by_me: false, reply: null, edited: false, created_at: '2026-12-01T10:00:00Z' } }],
          },
          { current_page: 1, last_page: 1, per_page: 50, total: 1 },
        ),
      ),
    )
    form({ kind: 'edit', reviewId: 'review-shawl' })
    expect(await screen.findByText(copy.editOver)).toBeInTheDocument()
    expect(screen.queryByRole('radio')).toBeNull()
  })
})
