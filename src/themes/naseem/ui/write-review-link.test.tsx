import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MOCK_SESSION_TOKEN } from '@/core/modules/account/mock-session'
import { MOCK_MUG, MOCK_SHIRT, resetRewardsMocks, rewardsHandlers } from '@/core/modules/account/rewards.mocks'
import { clearSession, saveSession } from '@/core/modules/account/session.store'
import { rememberOrder } from '@/core/modules/checkout/checkout.store'
import { ACCOUNT_TRACKING, GUEST_TRACKING } from '@/core/modules/reviews/reviews.mocks'
import { API, http, mockApi } from '@/core/test/api'
import { copy } from '../copy'
import { go } from './navigate'
import { WriteReviewLink } from './write-review-link'

vi.mock('./navigate', () => ({ go: vi.fn() }))

const server = mockApi()
const t = copy.ar
const browser = { apiUrl: API, store: 'demo', deviceId: null }
let asked: string[] = []

beforeEach(() => {
  resetRewardsMocks()
  vi.mocked(go).mockClear()
  localStorage.clear()
  asked = []
  server.use(
    http.get(`${API}/storefront/reviews/reviewable`, ({ request }) => {
      asked.push(new URL(request.url).searchParams.get('tracking_token') ?? 'account')
      return undefined
    }),
    ...rewardsHandlers,
  )
})
afterEach(() => clearSession(window, location.host))

const draw = (productId = MOCK_SHIRT, locale: 'ar' | 'en' = 'ar') =>
  render(
    <WriteReviewLink browser={browser} locale={locale} productId={productId} className="x" labels={t}>
      {t.writeReview}
    </WriteReviewLink>,
  )
const link = () => screen.getByRole('link', { name: new RegExp(`${t.writeReview}|${t.findingOrder}`) })
const order = (n: number, token: string) => rememberOrder(window, location.host, { number: n, tracking_token: token, placed_at: '2026-12-1' + n })

describe('write a review', () => {
  it('without scripts it is a link to the account', () => {
    draw(MOCK_SHIRT, 'en')
    expect(link()).toHaveAttribute('href', '/en/account')
  })

  it('signed in goes to the account form', () => {
    saveSession(window, location.host, { token: MOCK_SESSION_TOKEN, token_type: 'Bearer', expires_at: '2099-01-01T00:00:00Z', customer: { id: 'c' } as never })
    draw()
    fireEvent.click(link())
    expect(go).toHaveBeenCalledWith(`/account/reviews/write/${MOCK_SHIRT}`)
    expect(asked).toEqual([])
  })

  it('a guest with the product in an order goes to that order with review=1', async () => {
    order(1, GUEST_TRACKING)
    draw()
    fireEvent.click(link())
    await waitFor(() => expect(go).toHaveBeenCalledWith(`/orders/track/${GUEST_TRACKING}?review=1&product=${MOCK_SHIRT}`))
  })

  it('checks newer orders first and stops at the first match', async () => {
    order(1, 'old-unknown')
    order(2, GUEST_TRACKING)
    order(3, 'newest-unknown')
    draw()
    fireEvent.click(link())
    await waitFor(() => expect(go).toHaveBeenCalled())
    expect(asked).toEqual(['newest-unknown', GUEST_TRACKING])
  })

  it('no match shows the note', async () => {
    order(1, GUEST_TRACKING)
    draw(MOCK_MUG)
    fireEvent.click(link())
    expect(await screen.findByText(t.identityNeeded)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: t.signIn })).toHaveAttribute('href', '/account')
    expect(go).not.toHaveBeenCalled()
  })

  it('no orders on this device shows the note at once', () => {
    draw()
    fireEvent.click(link())
    expect(screen.getByText(t.identityNeeded)).toBeInTheDocument()
    expect(asked).toEqual([])
  })

  it('sign-in-required shows the sign-in note', async () => {
    order(1, ACCOUNT_TRACKING)
    draw()
    fireEvent.click(link())
    expect(await screen.findByText(t.signInToReview)).toBeInTheDocument()
    expect(go).not.toHaveBeenCalled()
  })

  it('busy while looking ignores a second click', async () => {
    order(1, GUEST_TRACKING)
    draw()
    fireEvent.click(link())
    expect(link()).toHaveAttribute('aria-busy', 'true')
    expect(link()).toHaveTextContent(t.findingOrder)
    fireEvent.click(link())
    await waitFor(() => expect(go).toHaveBeenCalledTimes(1))
    expect(asked).toHaveLength(1)
  })
})
