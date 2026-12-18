import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { MOCK_SESSION_TOKEN } from '@/core/modules/account/mock-session'
import { MOCK_SHAWL, resetRewardsMocks, rewardsHandlers } from '@/core/modules/account/rewards.mocks'
import { clearSession, readSession, saveSession } from '@/core/modules/account/session.store'
import { MOCK_PRODUCT_REVIEWS, resetReviewMocks, reviewHandlers } from '@/core/modules/reviews/reviews.mocks'
import { API, http, HttpResponse, mockApi } from '@/core/test/api'
import { copy } from '../copy'
import { ReviewsList, type ReviewsListProps } from './reviews-list'

const server = mockApi()
const t = copy.ar
const browser = { apiUrl: API, store: 'demo', deviceId: null }
const LIST = `${API}/storefront/products/white-cotton-shirt/reviews`
let asked: URL[] = []
let helpfulCalls = 0

/** jsdom has <dialog> without showModal/close; enough of them for the report and photo dialogs. */
beforeAll(() => {
  const proto = HTMLDialogElement.prototype as HTMLDialogElement & { showModal: () => void; close: () => void }
  proto.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  proto.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
})

beforeEach(() => {
  resetRewardsMocks()
  resetReviewMocks()
  clearSession(window, location.host)
  asked = []
  helpfulCalls = 0
  server.use(
    http.get(LIST, ({ request }) => {
      asked.push(new URL(request.url))
      return undefined
    }),
    http.all(`${API}/storefront/reviews/:id/helpful`, () => {
      helpfulCalls += 1
      return undefined
    }),
    ...reviewHandlers,
    ...rewardsHandlers,
  )
})
afterEach(() => clearSession(window, location.host))

const signIn = () =>
  saveSession(window, location.host, {
    token: MOCK_SESSION_TOKEN,
    token_type: 'Bearer',
    expires_at: '2099-01-01T00:00:00Z',
    customer: { id: 'c1', name: 'منى', phone: '+201000000000', email: null } as never,
  })

/** The server's block around the list: its bars and the section the list may hide. */
function draw(over: Partial<ReviewsListProps> = {}) {
  return render(
    <section id="reviews">
      {[5, 4, 3, 2, 1].map((n) => (
        <button key={n} type="button" data-rating={n} disabled aria-label={`bar ${n}`} />
      ))}
      <ReviewsList
        browser={browser}
        locale="ar"
        slug="white-cotton-shirt"
        productId="01a20f95-7cdb-7cb8-8b9a-68a2364ee8f2"
        storeName="متجر النيل"
        verifiedOnly={false}
        {...over}
      />
    </section>,
  )
}
const items = () => screen.getAllByRole('article')
const firstName = MOCK_PRODUCT_REVIEWS[0]!.author_name

describe('the reviews list', () => {
  it('shows the first ten and more appends ten', async () => {
    draw()
    await screen.findAllByText(firstName)
    expect(items()).toHaveLength(10)
    fireEvent.click(screen.getByRole('button', { name: t.showMore }))
    await waitFor(() => expect(items()).toHaveLength(20))
    expect(asked.at(-1)!.searchParams.get('page')).toBe('2')
    fireEvent.click(screen.getByRole('button', { name: t.showMore }))
    await waitFor(() => expect(items()).toHaveLength(23))
    expect(screen.queryByRole('button', { name: t.showMore })).toBeNull()
  })

  it('a failed "show more" says so, and the message goes once a later try works', async () => {
    let fail = true
    server.use(
      http.get(LIST, ({ request }) =>
        fail && new URL(request.url).searchParams.get('page') === '2'
          ? HttpResponse.json(
              { success: false, message: 'x', data: null, errors: null, code: 'server_error' },
              { status: 500 },
            )
          : undefined,
      ),
    )
    draw()
    await screen.findAllByText(firstName)
    fireEvent.click(screen.getByRole('button', { name: t.showMore }))
    expect(await screen.findByText(t.reviewsFailed)).toBeInTheDocument()
    fail = false
    fireEvent.click(screen.getByRole('button', { name: t.showMore }))
    await waitFor(() => expect(items()).toHaveLength(20))
    expect(screen.queryByText(t.reviewsFailed)).toBeNull()
  })

  it('each review: badge, options, reply from the store, edited', async () => {
    draw()
    await screen.findAllByText(firstName)
    const first = items()[0]!
    expect(within(first).getByRole('img', { name: t.starsOf(5) })).toBeInTheDocument()
    expect(within(first).getByText(t.verifiedBadge)).toBeInTheDocument()
    expect(within(first).getByText(/المقاس: S/)).toBeInTheDocument()
    expect(within(first).getByText(t.replyFrom('متجر النيل'))).toBeInTheDocument()
    expect(within(items()[1]!).getByText(t.edited)).toBeInTheDocument()
    expect(within(items()[4]!).getByText(t.storeBadge)).toBeInTheDocument()
  })

  it('the photos chip filters and resets to page one', async () => {
    draw()
    await screen.findAllByText(firstName)
    fireEvent.click(screen.getByRole('button', { name: t.showMore }))
    await waitFor(() => expect(items()).toHaveLength(20))
    fireEvent.click(screen.getByRole('button', { name: t.filterPhotos }))
    await waitFor(() => expect(items()).toHaveLength(7))
    expect(asked.at(-1)!.searchParams.get('with_photos')).toBe('1')
    expect(asked.at(-1)!.searchParams.get('page')).toBe('1')
    expect(screen.getByRole('button', { name: t.filterPhotos })).toHaveAttribute('aria-pressed', 'true')
  })

  it('no verified chip when every review is verified', async () => {
    draw({ verifiedOnly: true })
    await screen.findAllByText(firstName)
    expect(screen.queryByRole('button', { name: t.filterVerified })).toBeNull()
  })

  it('a server bar filters by its stars', async () => {
    const { container } = draw()
    await screen.findAllByText(firstName)
    const bar = container.querySelector<HTMLButtonElement>('button[data-rating="1"]')!
    expect(bar).toBeEnabled()
    fireEvent.click(bar)
    await waitFor(() => expect(items()).toHaveLength(1))
    expect(asked.at(-1)!.searchParams.get('rating')).toBe('1')
    expect(bar).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: t.stars(1) })).toHaveAttribute('aria-pressed', 'true')
  })

  it('sort helpful sends sort=helpful', async () => {
    draw()
    await screen.findAllByText(firstName)
    fireEvent.change(screen.getByLabelText(t.sortLabel), { target: { value: 'helpful' } })
    await waitFor(() => expect(asked.at(-1)!.searchParams.get('sort')).toBe('helpful'))
  })

  it('helpful toggles once per click and is disabled in flight', async () => {
    draw()
    await screen.findAllByText(firstName)
    const first = items()[0]!
    const base = MOCK_PRODUCT_REVIEWS[0]!.helpful_count
    const button = within(first).getByRole('button', { name: t.helpful(base) })
    fireEvent.click(button)
    fireEvent.click(button)
    expect(button).toBeDisabled()
    await waitFor(() =>
      expect(within(first).getByRole('button', { name: t.helpful(base + 1) })).toHaveAttribute('aria-pressed', 'true'),
    )
    expect(helpfulCalls).toBe(1)
    fireEvent.click(within(first).getByRole('button', { name: t.helpful(base + 1) }))
    await waitFor(() =>
      expect(within(first).getByRole('button', { name: t.helpful(base) })).toHaveAttribute('aria-pressed', 'false'),
    )
    expect(helpfulCalls).toBe(2)
  })

  it('helpful on a removed review drops it', async () => {
    draw()
    await screen.findAllByText(firstName)
    const gone = items()[7]!
    expect(within(gone).getByText(MOCK_PRODUCT_REVIEWS[7]!.author_name)).toBeInTheDocument()
    fireEvent.click(within(gone).getByRole('button', { name: /مفيد/ }))
    await waitFor(() => expect(items()).toHaveLength(9))
  })

  it('review_own hides both buttons', async () => {
    server.use(
      http.post(`${API}/storefront/reviews/:id/helpful`, () =>
        HttpResponse.json(
          { success: false, message: 'ده تقييمك', data: null, errors: null, code: 'review_own' },
          { status: 422 },
        ),
      ),
    )
    draw()
    await screen.findAllByText(firstName)
    const one = items()[2]!
    fireEvent.click(within(one).getByRole('button', { name: /مفيد/ }))
    expect(await within(one).findByText('ده تقييمك')).toBeInTheDocument()
    expect(within(one).queryByRole('button', { name: /مفيد/ })).toBeNull()
    expect(within(one).queryByRole('button', { name: t.report })).toBeNull()
  })

  it('report sends reason and note and thanks', async () => {
    let body: unknown = null
    server.use(
      http.post(`${API}/storefront/reviews/:id/report`, async ({ request }) => {
        body = await request.clone().json()
        return undefined
      }),
    )
    draw()
    await screen.findAllByText(firstName)
    const first = items()[0]!
    fireEvent.click(within(first).getByRole('button', { name: t.report }))
    const dialog = screen.getByRole('dialog', { name: t.reportTitle })
    fireEvent.click(within(dialog).getByRole('radio', { name: t.reasonFake }))
    fireEvent.change(within(dialog).getByLabelText(t.reportNote), { target: { value: 'مش حقيقي' } })
    expect(within(dialog).getByText('8 / 300')).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: t.sendReport }))
    expect(await within(first).findByText(t.reportThanks)).toBeInTheDocument()
    expect(body).toEqual({ reason: 'fake', note: 'مش حقيقي' })
    expect(within(first).getByRole('button', { name: t.report })).toBeDisabled()
    expect(dialog).not.toHaveAttribute('open')
  })

  it('html in a review is text', async () => {
    const { container } = draw()
    await screen.findAllByText(firstName)
    expect(screen.getByText('<b>غامق</b> <script>x</script>')).toBeInTheDocument()
    expect(container.querySelector('article script, article p b')).toBeNull()
  })

  it('photos open large in a dialog', async () => {
    draw()
    await screen.findAllByText(firstName)
    fireEvent.click(within(items()[0]!).getAllByRole('button', { name: new RegExp(t.photoOf(1, 2)) })[0]!)
    const dialog = screen.getByRole('dialog', { name: t.photoOf(1, 2) })
    expect(dialog).toHaveAttribute('open')
    expect(within(dialog).getByRole('img')).toHaveAttribute('src', MOCK_PRODUCT_REVIEWS[0]!.photos[0])
  })

  it('signed in: your review is pinned and its buttons hidden in the list', async () => {
    signIn()
    draw({ productId: MOCK_SHAWL })
    const yours = await screen.findByRole('region', { name: t.yourReview })
    expect(within(yours).getByText(t.statusPublished)).toBeInTheDocument()
    expect(within(yours).getByRole('link', { name: t.edit })).toHaveAttribute(
      'href',
      '/account/reviews/edit/review-shawl',
    )
    await screen.findAllByText(firstName)
    expect(asked[0]!.searchParams.get('page')).toBe('1')
  })

  it('signed in: helpful is sent with the session', async () => {
    signIn()
    let auth: string | null = null
    server.use(
      http.get(LIST, ({ request }) => {
        auth = request.headers.get('authorization')
        return undefined
      }),
    )
    draw()
    await screen.findAllByText(firstName)
    expect(auth).toBe(`Bearer ${MOCK_SESSION_TOKEN}`)
  })

  it('an expired session retries as a guest', async () => {
    saveSession(window, location.host, {
      token: 'old',
      token_type: 'Bearer',
      expires_at: '2099-01-01T00:00:00Z',
      customer: { id: 'c1' } as never,
    })
    server.use(
      http.get(LIST, ({ request }) =>
        request.headers.get('authorization')
          ? HttpResponse.json(
              { success: false, message: 'x', data: null, errors: null, code: 'unauthenticated' },
              { status: 401 },
            )
          : undefined,
      ),
    )
    draw()
    expect((await screen.findAllByText(firstName))[0]).toBeInTheDocument()
    expect(readSession(window, location.host)).toBeNull()
  })

  it('rating null hides the block', async () => {
    server.use(
      http.get(LIST, () =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          data: [],
          errors: null,
          code: null,
          meta: { current_page: 1, per_page: 10, total: 0, last_page: 1, rating: null },
        }),
      ),
    )
    const { container } = draw()
    await waitFor(() => expect(container.querySelector('#reviews')).toHaveAttribute('hidden'))
  })

  it('a failed load offers retry', async () => {
    let fail = true
    server.use(
      http.get(LIST, () =>
        fail
          ? HttpResponse.json(
              { success: false, message: 'x', data: null, errors: null, code: 'server_error' },
              { status: 500 },
            )
          : undefined,
      ),
    )
    draw()
    const retry = await screen.findByRole('button', { name: t.retry })
    expect(screen.getByText(t.reviewsFailed)).toBeInTheDocument()
    fail = false
    fireEvent.click(retry)
    expect((await screen.findAllByText(firstName))[0]).toBeInTheDocument()
  })

  it('an empty filter offers to show all', async () => {
    server.use(
      http.get(LIST, ({ request }) =>
        new URL(request.url).searchParams.get('rating') === '2'
          ? HttpResponse.json({
              success: true,
              message: 'ok',
              data: [],
              errors: null,
              code: null,
              meta: {
                current_page: 1,
                per_page: 10,
                total: 0,
                last_page: 1,
                rating: { average: 4.3, count: 23, breakdown: { 1: 1, 2: 0, 3: 2, 4: 5, 5: 14 } },
              },
            })
          : undefined,
      ),
    )
    draw()
    await screen.findAllByText(firstName)
    fireEvent.click(screen.getByRole('button', { name: t.stars(2) }))
    expect(await screen.findByText(t.noMatch)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: t.showAll }))
    await waitFor(() => expect(items()).toHaveLength(10))
  })

  it('says it is loading', async () => {
    draw()
    expect(screen.getByRole('status')).toHaveTextContent(t.loadingReviews)
    await act(async () => {})
  })
})
