import { fireEvent, render as draw, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MOCK_SESSION_TOKEN } from '@/core/modules/account/account.mocks'
import { MOCK_SHIRT, resetRewardsMocks, rewardsHandlers } from '@/core/modules/account/rewards.mocks'
import { API, ctx, http, HttpResponse, mockApi } from '@/core/test/api'
import { accountCopy } from './copy'
import { ReviewsSection } from './reviews-section'

const server = mockApi()
const copy = accountCopy('ar')
const num = (n: number) => new Intl.NumberFormat('ar').format(n)
const fill = (template: string, values: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k]))
const REVIEWABLE = `${API}/storefront/reviews/reviewable`
let deletes: string[] = []

const section = () => {
  const onExpired = vi.fn()
  draw(<ReviewsSection ctx={ctx} token={MOCK_SESSION_TOKEN} locale="ar" copy={copy} country="EG" onExpired={onExpired} onCustomer={() => {}} />)
  return onExpired
}
const tab = (name: string) => screen.getByRole('tab', { name })
const rows = () => within(screen.getByRole('list', { name: copy.reviews })).getAllByRole('listitem')
const settings = { enabled: true, verified_only: true, requires_approval: true, max_photos: 3, photo_max_kb: 4096, max_body_chars: 2000, edit_days: 30, reward_points: 20 }
const listed = (data: unknown, meta: Record<string, number>) => HttpResponse.json({ success: true, message: 'ok', data, errors: null, code: null, meta })
const product = (n: number) => ({ product: { id: `p-${n}`, slug: `p-${n}`, name: `منتج ${n}`, image: null }, options: {}, review: null })

beforeEach(() => {
  resetRewardsMocks()
  deletes = []
  server.use(
    http.delete(`${API}/storefront/reviews/:id`, ({ params }) => {
      deletes.push(String(params.id))
      return undefined
    }),
    ...rewardsHandlers,
  )
})

describe('my reviews', () => {
  it('two tabs with their counts; waiting rows show what was bought and a link to rate it', async () => {
    section()
    expect(await screen.findByRole('tab', { name: fill(copy.toReviewTab, { total: num(2) }) })).toHaveAttribute('aria-selected', 'true')
    expect(tab(fill(copy.reviewedTab, { total: num(1) }))).toHaveAttribute('aria-selected', 'false')
    expect(rows()).toHaveLength(2)
    const shirt = rows()[0]!
    expect(within(shirt).getByText('قميص قطن أبيض')).toBeInTheDocument()
    expect(within(shirt).getByText('المقاس: S')).toBeInTheDocument()
    expect(within(shirt).getByRole('link', { name: copy.rate })).toHaveAttribute('href', `/account/reviews/write/${MOCK_SHIRT}`)
  })

  it('a written review: its stars, title, where it stands, the points, until when it can change, and edit', async () => {
    section()
    fireEvent.click(await screen.findByRole('tab', { name: fill(copy.reviewedTab, { total: num(1) }) }))
    const [shawl] = await waitFor(() => {
      const found = rows()
      expect(found[0]).toHaveTextContent('شال صوف مطرّز')
      return found
    })
    expect(within(shawl!).getByRole('img', { name: fill(copy.stars, { n: num(5) }) })).toBeInTheDocument()
    expect(within(shawl!).getByText('جودة ممتازة')).toBeInTheDocument()
    expect(within(shawl!).getByText(copy.reviewPublished)).toBeInTheDocument()
    expect(within(shawl!).getByText(fill(copy.reviewPoints, { n: num(20) }))).toBeInTheDocument()
    expect(within(shawl!).getByText(new RegExp(fill(copy.editUntil, { date: '.+' })))).toBeInTheDocument()
    expect(within(shawl!).getByRole('link', { name: copy.reviewEdit })).toHaveAttribute('href', '/account/reviews/edit/review-shawl')
  })

  it('delete asks first, warns about the points, then the product is waiting again', async () => {
    section()
    fireEvent.click(await screen.findByRole('tab', { name: fill(copy.reviewedTab, { total: num(1) }) }))
    fireEvent.click(await screen.findByRole('button', { name: copy.reviewDelete }))
    expect(screen.getByText(copy.reviewDeleteConfirm)).toBeInTheDocument()
    expect(screen.getByText(fill(copy.reviewDeletePoints, { n: num(20) }))).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: copy.cancel }))
    expect(deletes).toEqual([])
    fireEvent.click(screen.getByRole('button', { name: copy.reviewDelete }))
    fireEvent.click(screen.getByRole('button', { name: copy.reviewDeleteYes }))
    fireEvent.click(screen.queryByRole('button', { name: copy.reviewDeleteYes }) ?? document.body)
    expect(await screen.findByText(copy.noReviews)).toBeInTheDocument()
    expect(deletes).toEqual(['review-shawl'])
    expect(tab(fill(copy.toReviewTab, { total: num(3) }))).toBeInTheDocument()
  })

  it('a review past its edit window: no edit, and says so', async () => {
    server.use(
      http.get(REVIEWABLE, ({ request }) => {
        const reviewed = new URL(request.url).searchParams.get('status') === 'reviewed'
        const item = {
          ...product(1),
          review: { id: 'r-1', product_id: 'p-1', rating: 3, title: null, body: 'كويس بس المقاس صغير شوية عن المتوقع', status: 'rejected', can_edit: false, editable_until: null, points_awarded: 0, photos: [], photo_ids: [], options: {}, author_name: 'منى س.', verified_purchase: true, from_store: false, helpful_count: 0, helpful_by_me: false, reply: null, edited: false, created_at: '2026-12-01T10:00:00Z' },
        }
        return listed({ settings, items: reviewed ? [item] : [] }, { current_page: 1, last_page: 1, per_page: 20, total: reviewed ? 1 : 0 })
      }),
    )
    section()
    expect(await screen.findByText(copy.allReviewed)).toBeInTheDocument()
    fireEvent.click(tab(fill(copy.reviewedTab, { total: num(1) })))
    const [row] = await waitFor(() => rows())
    expect(within(row!).getByText(/كويس بس المقاس/)).toBeInTheDocument()
    expect(within(row!).getByText(copy.reviewRejected)).toBeInTheDocument()
    expect(within(row!).getByText(copy.editOver)).toBeInTheDocument()
    expect(within(row!).queryByRole('link', { name: copy.reviewEdit })).toBeNull()
    expect(within(row!).queryByText(new RegExp(fill(copy.reviewPoints, { n: '.+' })))).toBeNull()
  })

  it('more than a page: «show more» adds the next one', async () => {
    const all = Array.from({ length: 25 }, (_, i) => product(i + 1))
    server.use(
      http.get(REVIEWABLE, ({ request }) => {
        const url = new URL(request.url)
        if (url.searchParams.get('status') === 'reviewed') return listed({ settings, items: [] }, { current_page: 1, last_page: 1, per_page: 20, total: 0 })
        const page = Number(url.searchParams.get('page'))
        return listed({ settings, items: all.slice((page - 1) * 20, page * 20) }, { current_page: page, last_page: 2, per_page: 20, total: 25 })
      }),
    )
    section()
    await screen.findByRole('tab', { name: fill(copy.toReviewTab, { total: num(25) }) })
    expect(rows()).toHaveLength(20)
    fireEvent.click(screen.getByRole('button', { name: copy.more }))
    await waitFor(() => expect(rows()).toHaveLength(25))
    expect(screen.queryByRole('button', { name: copy.more })).toBeNull()
  })

  it('the store takes no reviews: says so, nothing else', async () => {
    server.use(http.get(REVIEWABLE, () => listed({ settings: { ...settings, enabled: false }, items: [] }, { current_page: 1, last_page: 1, per_page: 20, total: 0 })))
    section()
    expect(await screen.findByText(copy.reviewsOff)).toBeInTheDocument()
    expect(screen.queryByRole('tab')).toBeNull()
  })

  it('the session ended: handed back', async () => {
    server.use(http.get(REVIEWABLE, () => HttpResponse.json({ success: false, message: 'x', data: null, errors: null, code: 'unauthenticated' }, { status: 401 })))
    const onExpired = section()
    await waitFor(() => expect(onExpired).toHaveBeenCalled())
  })
})
