import { fireEvent, render as draw, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToString } from 'react-dom/server'
import { checkoutHandlers } from '@/core/modules/checkout/checkout.mocks'
import { resetRewardsMocks, rewardsHandlers } from '@/core/modules/account/rewards.mocks'
import type { StorefrontReviewsConfig } from '@/core/contract/curated'
import { formatMoney } from '@/core/shared/money'
import { API, http, HttpResponse, mockApi } from '@/core/test/api'
import orderFixture from '@/core/test/fixtures/order.demo.json'
import { orderCopy } from './copy'
import { OrderView } from './order-view'

const server = mockApi()
const TRACK = `${API}/storefront/orders/track/demo-token`
const copy = orderCopy('ar')
const egp = (minor: number) => formatMoney(minor, 'EGP', 'ar')
const text = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ')

const envelope = (data: unknown, status = 200) =>
  HttpResponse.json({ success: status < 400, message: 'ok', data, errors: null, code: null }, { status })
const serve = (over: Record<string, unknown>) => server.use(http.get(TRACK, () => envelope({ ...orderFixture, ...over })))

function renderOrder(props: { token?: string; placed?: boolean; reviews?: StorefrontReviewsConfig | null } = {}) {
  return draw(
    <OrderView
      apiUrl={API}
      store="demo"
      locale="ar"
      deviceId="device-1"
      token={props.token ?? 'demo-token'}
      placed={props.placed ?? false}
      copy={copy}
      reviews={props.reviews ?? null}
    />,
  )
}

beforeEach(() => {
  server.use(...checkoutHandlers)
})

describe('OrderView', () => {
  it('thanks the shopper right after ordering', async () => {
    renderOrder({ placed: true })
    expect(await screen.findByRole('heading', { level: 1, name: 'شكرًا منى أحمد، وصلنا طلبك!' })).toBeInTheDocument()
    expect(screen.getByText('#10482')).toBeInTheDocument()
    expect(screen.getByTestId('plt-order-date').textContent).not.toBe('')
  })

  it('names the order when opened later', async () => {
    renderOrder()
    expect(await screen.findByRole('heading', { level: 1, name: 'طلب رقم #10482' })).toBeInTheDocument()
    expect(screen.getByTestId('plt-order-date').textContent).not.toBe('')
  })

  it('copies the link and says so', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    renderOrder()
    fireEvent.click(await screen.findByRole('button', { name: copy.copyLink }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(location.href))
    expect(await screen.findByText(copy.copied)).toBeInTheDocument()
  })

  it('the copied link leaves out ?placed, so it reads as tracking later', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    history.pushState(null, '', '/orders/track/demo-token?placed=1')
    renderOrder({ placed: true })
    fireEvent.click(await screen.findByRole('button', { name: copy.copyLink }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${location.origin}/orders/track/demo-token`))
    history.pushState(null, '', '/')
  })

  it('draws the steps as a list with the current one marked', async () => {
    renderOrder()
    const steps = await screen.findByRole('list', { name: copy.stepsLabel })
    const items = within(steps).getAllByRole('listitem')
    expect(items).toHaveLength(5)
    expect(items[0]).toHaveAttribute('aria-current', 'step')
    expect(screen.getByTestId('plt-order-status')).toHaveTextContent(copy.status.pending)
  })

  it('shows what is due, never the total as due', async () => {
    renderOrder()
    const due = await screen.findByTestId('plt-order-due')
    expect(text(due.textContent)).toContain(copy.due)
    expect(text(due.textContent)).toContain(text(egp(50000)))
    expect(text(screen.getByTestId('plt-order-total').textContent)).toContain(copy.total)
  })

  it('paid in advance, and fully paid', async () => {
    serve({ prepaid_amount: 50000, due_amount: 0 })
    renderOrder()
    expect(await screen.findByText(copy.prepaid)).toBeInTheDocument()
    expect(screen.getByText(copy.paidInFull)).toBeInTheDocument()
    expect(screen.queryByTestId('plt-order-due')).toBeNull()
  })

  it('returned pieces and points', async () => {
    serve({
      status: 'delivered',
      points_earned: 50,
      items: [{ ...orderFixture.items[0], returned_quantity: 1 }, orderFixture.items[1]],
    })
    renderOrder()
    expect(await screen.findByText('اترجع 1')).toBeInTheDocument()
    expect(screen.getByText('+50 نقطة بعد الاستلام')).toBeInTheDocument()
  })

  it('confirms the order for the store', async () => {
    serve({ confirmation_can_answer: true })
    renderOrder()
    fireEvent.click(await screen.findByRole('button', { name: copy.confirmOrder }))
    await waitFor(() => expect(screen.getByTestId('plt-order-status')).toHaveTextContent(copy.status.confirmed))
    expect(screen.queryByRole('button', { name: copy.confirmOrder })).toBeNull()
  })

  it('asks before declining', async () => {
    serve({ confirmation_can_answer: true })
    renderOrder()
    fireEvent.click(await screen.findByRole('button', { name: copy.declineOrder }))
    expect(screen.getByText(copy.areYouSure)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: copy.yesDecline }))
    await waitFor(() => expect(screen.getByTestId('plt-order-status')).toHaveTextContent(copy.status.cancelled))
  })

  it('a late answer says the order changed', async () => {
    serve({ confirmation_can_answer: true })
    server.use(
      http.post(`${TRACK}/confirm`, () => envelope({ outcome: 'late_answer', order: { ...orderFixture, status: 'cancelled' } })),
    )
    renderOrder()
    fireEvent.click(await screen.findByRole('button', { name: copy.confirmOrder }))
    expect(await screen.findByText(copy.lateAnswer)).toBeInTheDocument()
  })

  it('a confirmation the store recorded for the shopper (marked_confirmed) reads as confirmed', async () => {
    serve({ confirmation_can_answer: true })
    server.use(
      http.post(`${TRACK}/confirm`, () => envelope({ outcome: 'marked_confirmed', order: { ...orderFixture, status: 'confirmed' } })),
    )
    renderOrder()
    fireEvent.click(await screen.findByRole('button', { name: copy.confirmOrder }))
    expect(await screen.findByText(copy.answerConfirmed)).toBeInTheDocument()
    expect(screen.queryByText(copy.answerDeclined)).toBeNull()
  })

  it('an unknown token', async () => {
    renderOrder({ token: 'nope' })
    expect(await screen.findByText(copy.notFound)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: copy.backHome })).toHaveAttribute('href', '/')
  })

  it('a network failure, then try again', async () => {
    let calls = 0
    server.use(
      http.get(TRACK, () => {
        calls++
        return calls === 1 ? HttpResponse.error() : envelope(orderFixture)
      }),
    )
    renderOrder()
    fireEvent.click(await screen.findByRole('button', { name: copy.retry }))
    expect(await screen.findByRole('heading', { level: 1, name: 'طلب رقم #10482' })).toBeInTheDocument()
  })
})

describe('rate your purchases on the order page', () => {
  const REVIEWS: StorefrontReviewsConfig = { enabled: true, verified_only: true, requires_approval: true, max_photos: 3, photo_max_kb: 4096, max_body_chars: 2000, edit_days: 30, reward_points: 0 }
  beforeEach(() => {
    resetRewardsMocks()
    server.use(...rewardsHandlers)
  })

  it('shows on a delivered order of a store that takes reviews', async () => {
    serve({ status: 'delivered' })
    renderOrder({ reviews: REVIEWS })
    expect(await screen.findByRole('region', { name: copy.rateTitle })).toBeInTheDocument()
  })

  it('no section unless delivered and reviews on', async () => {
    serve({ status: 'shipped' })
    const { unmount } = renderOrder({ reviews: REVIEWS })
    await screen.findByRole('heading', { level: 1 })
    await new Promise((r) => setTimeout(r, 30))
    expect(screen.queryByRole('region', { name: copy.rateTitle })).toBeNull()
    unmount()
    serve({ status: 'delivered' })
    renderOrder({ reviews: { ...REVIEWS, enabled: false } })
    await screen.findByRole('heading', { level: 1 })
    await new Promise((r) => setTimeout(r, 30))
    expect(screen.queryByRole('region', { name: copy.rateTitle })).toBeNull()
  })
})

// With JavaScript off the island never mounts: the page's <noscript> note hides this mark, so only the note shows.
it('the waiting state drawn on the server is marked for no-JS pages', () => {
  const html = renderToString(
    <OrderView
      apiUrl={API}
      store="demo"
      locale="ar"
      deviceId="device-1"
      token="demo-token"
      placed={false}
      copy={copy}
      reviews={null}
    />,
  )
  expect(html).toContain('data-plt-waiting')
})
