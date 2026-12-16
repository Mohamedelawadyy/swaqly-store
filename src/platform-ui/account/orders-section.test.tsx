import { fireEvent, render as draw, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { accountHandlers, MOCK_SESSION_TOKEN, resetAccountMocks } from '@/core/modules/account/account.mocks'
import { readCart } from '@/core/modules/cart'
import { API, ctx, http, HttpResponse, mockApi } from '@/core/test/api'
import { accountCopy } from './copy'
import { OrdersSection } from './orders-section'

const server = mockApi()
const copy = accountCopy('ar')
let reorders = 0

const section = (onExpired = vi.fn()) => {
  draw(<OrdersSection ctx={ctx} token={MOCK_SESSION_TOKEN} locale="ar" copy={copy} country="EG" onExpired={onExpired} onCustomer={() => {}} />)
  return onExpired
}
const cards = () => within(screen.getByRole('list', { name: copy.orders })).getAllByRole('listitem')

beforeEach(() => {
  localStorage.clear()
  resetAccountMocks()
  reorders = 0
  server.use(
    http.post(`${API}/storefront/me/orders/:number/reorder`, () => {
      reorders += 1
      return undefined
    }),
    ...accountHandlers,
  )
})

describe('my orders', () => {
  it('lists orders with status, date, items and what is due, and links to each order page', async () => {
    section()
    await waitFor(() => expect(cards()).toHaveLength(10))
    const first = cards()[0]!
    expect(within(first).getByText('طلب #10482')).toBeInTheDocument()
    expect(within(first).getByText(copy.status.delivered)).toBeInTheDocument()
    expect(within(first).getByText(copy.paidInFull)).toBeInTheDocument()
    expect(within(first).getByText('2 قطعة', { exact: false })).toBeInTheDocument()
    expect(within(first).getByRole('link', { name: copy.details })).toHaveAttribute('href', '/orders/track/demo-token')
    expect(within(cards()[2]!).getByText(copy.status.cancelled)).toBeInTheDocument()
  })

  it('show more brings the next page', async () => {
    section()
    fireEvent.click(await screen.findByRole('button', { name: copy.more }))
    await waitFor(() => expect(cards()).toHaveLength(12))
    expect(screen.queryByRole('button', { name: copy.more })).toBeNull()
  })

  it('no orders: says why, and offers tracking by number', async () => {
    server.use(http.get(`${API}/storefront/me/orders`, () => HttpResponse.json({ success: true, message: 'ok', data: [], errors: null, code: null, meta: { current_page: 1, per_page: 10, total: 0, last_page: 1 } })))
    section()
    expect(await screen.findByText(copy.ordersEmpty)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: copy.findOrder })).toHaveAttribute('href', '/orders')
  })

  it('order again puts what is still sold in the cart and names the rest; one click, one request', async () => {
    section()
    await waitFor(() => expect(cards()).toHaveLength(10))
    const again = within(cards()[0]!).getByRole('button', { name: copy.orderAgain })
    fireEvent.click(again)
    fireEvent.click(again)
    const note = await within(cards()[0]!).findByRole('status')
    expect(note).toHaveTextContent('ضفنا 1 من 2 منتجات للسلة.')
    expect(note).toHaveTextContent('مش متاح: كوب سيراميك')
    expect(within(cards()[0]!).getByRole('link', { name: copy.goToCart })).toHaveAttribute('href', '/cart')
    expect(reorders).toBe(1)
    expect(readCart(window, location.host)).toEqual([expect.objectContaining({ product_id: '01a20f95-7cdb-7cb8-8b9a-68a2364ee8f2', quantity: 1 })])
  })

  it('a store that stopped taking orders says so', async () => {
    server.use(http.post(`${API}/storefront/me/orders/:number/reorder`, () => HttpResponse.json({ success: false, message: 'x', data: null, errors: null, code: 'store_winding_down' }, { status: 409 })))
    section()
    await waitFor(() => expect(cards()).toHaveLength(10))
    fireEvent.click(within(cards()[0]!).getByRole('button', { name: copy.orderAgain }))
    expect(await within(cards()[0]!).findByRole('alert')).toHaveTextContent(copy.notTaking)
  })

  it('a failed load offers to try again', async () => {
    server.use(http.get(`${API}/storefront/me/orders`, () => HttpResponse.error()))
    section()
    expect(await screen.findByRole('alert')).toHaveTextContent(copy.failed)
    server.resetHandlers()
    server.use(...accountHandlers)
    fireEvent.click(screen.getByRole('button', { name: copy.retry }))
    await waitFor(() => expect(cards()).toHaveLength(10))
  })

  it('401 means the session is over', async () => {
    server.use(http.get(`${API}/storefront/me/orders`, () => HttpResponse.json({ success: false, message: 'x', data: null, errors: null, code: 'unauthenticated' }, { status: 401 })))
    const expired = section()
    await waitFor(() => expect(expired).toHaveBeenCalledTimes(1))
  })
})
