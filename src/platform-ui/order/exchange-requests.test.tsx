import { fireEvent, render as draw, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { checkoutHandlers } from '@/core/modules/checkout/checkout.mocks'
import { formatMoney } from '@/core/shared/money'
import { API, http, HttpResponse, mockApi } from '@/core/test/api'
import orderFixture from '@/core/test/fixtures/order.demo.json'
import { orderCopy } from './copy'
import { OrderView } from './order-view'

const server = mockApi()
const TRACK = `${API}/storefront/orders/track/demo-token`
const WITHDRAW = `${API}/storefront/orders/track/demo-token/exchange-requests/x1/withdraw`
const copy = orderCopy('ar')
const egp = (minor: number) => formatMoney(minor, 'EGP', 'ar').replace(/\s+/g, ' ')
const text = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ')
const envelope = (data: unknown, status = 200) =>
  HttpResponse.json({ success: status < 400, message: 'ok', data, errors: null, code: null }, { status })

const request = (over: Record<string, unknown> = {}) => ({
  id: 'x1',
  status: 'requested',
  lines: [
    {
      order_item_id: 'i1',
      quantity: 1,
      wanted_variant_id: 'v-l',
      wanted_options: { size: 'L' },
      returned_unit_amount: 30000,
      returned_net_amount: 30000,
      wanted_unit_amount: 35000,
      reason: 'wrong_size',
    },
  ],
  note: 'المقاس صغير',
  currency: 'EGP',
  requested_at: '2026-12-20T10:00:00Z',
  expires_at: '2026-12-27T10:00:00Z',
  decided_at: null,
  exchange_order: null,
  estimated_difference: { direction: 'collect', amount: 5000 },
  estimate_note: 'shipping_may_apply',
  difference: { direction: 'none', amount: null },
  completion_outcome: 'none',
  ...over,
})
const orderWith = (exchange: Record<string, unknown>) => ({ ...orderFixture, status: 'delivered', exchange_request: exchange })
const serve = (exchange: Record<string, unknown>) => server.use(http.get(TRACK, () => envelope(orderWith(exchange))))

const renderOrder = () =>
  draw(<OrderView apiUrl={API} store="demo" locale="ar" deviceId="device-1" token="demo-token" placed={false} copy={copy} reviews={null} />)
const section = () => screen.getByRole('region', { name: copy.exchangeTitle })

beforeEach(() => {
  server.use(...checkoutHandlers)
})

describe('exchange requests on the tracking page', () => {
  it('a waiting request: its status, what is wanted and why, the estimate with its note, and «withdraw»', async () => {
    serve({ state: 'requested', allowed_until: '2026-12-30T00:00:00Z', requests: [request()] })
    renderOrder()
    const card = await screen.findByTestId('plt-exchange-request')
    expect(card).toHaveTextContent(copy.exchangeStatus.requested)
    expect(card).toHaveTextContent('1 قطعة بـ L')
    expect(card).toHaveTextContent(copy.exchangeReason.wrong_size)
    expect(card).toHaveTextContent('المقاس صغير')
    expect(text(card.textContent)).toContain(egp(5000))
    expect(card).toHaveTextContent(copy.exchangeShippingMayApply)
    expect(within(card).getByRole('button', { name: copy.exchangeWithdraw })).toBeInTheDocument()
  })

  it('withdraw asks first, then shows the order the answer brings', async () => {
    serve({ state: 'requested', allowed_until: '2026-12-30T00:00:00Z', requests: [request()] })
    let calls = 0
    server.use(
      http.post(WITHDRAW, () => {
        calls++
        return envelope({ exchange_request: request({ status: 'withdrawn' }), order: orderWith({ state: 'open', allowed_until: '2026-12-30T00:00:00Z', requests: [request({ status: 'withdrawn' })] }) })
      }),
    )
    renderOrder()
    fireEvent.click(await screen.findByRole('button', { name: copy.exchangeWithdraw }))
    expect(calls).toBe(0)
    fireEvent.click(screen.getByRole('button', { name: copy.exchangeWithdrawYes }))
    expect(await screen.findByText(copy.exchangeWithdrawn)).toBeInTheDocument()
    expect(calls).toBe(1)
    expect(screen.getByTestId('plt-exchange-request')).toHaveTextContent(copy.exchangeStatus.withdrawn)
    expect(screen.queryByRole('button', { name: copy.exchangeWithdraw })).toBeNull()
    expect(section()).toHaveTextContent('تقدر تطلب استبدال لحد')
  })

  it('the store answered first: said so, and the order read again in place', async () => {
    let reads = 0
    server.use(
      http.get(TRACK, () => {
        reads++
        return envelope(
          orderWith({ state: 'closed', allowed_until: null, requests: [request(reads === 1 ? {} : { status: 'declined' })] }),
        )
      }),
      http.post(WITHDRAW, () =>
        HttpResponse.json({ success: false, message: 'x', data: null, errors: { status: 'declined' }, code: 'exchange_request_already_decided' }, { status: 409 }),
      ),
    )
    renderOrder()
    fireEvent.click(await screen.findByRole('button', { name: copy.exchangeWithdraw }))
    fireEvent.click(screen.getByRole('button', { name: copy.exchangeWithdrawYes }))
    expect(await screen.findByText(copy.exchangeChanged)).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('plt-exchange-request')).toHaveTextContent(copy.exchangeStatus.declined))
    expect(reads).toBe(2)
  })

  it('accepted: the difference, and a link to the new order; declined says only that', async () => {
    serve({
      state: 'closed',
      allowed_until: null,
      requests: [
        request({ status: 'declined', id: 'x0' }),
        request({
          status: 'accepted',
          difference: { direction: 'refund', amount: 2000 },
          exchange_order: { number: 10490, status: 'confirmed', tracking_token: 'tok-2' },
        }),
      ],
    })
    renderOrder()
    const [newest, older] = await screen.findAllByTestId('plt-exchange-request')
    expect(newest).toHaveTextContent(copy.exchangeStatus.accepted)
    expect(text(newest!.textContent)).toContain(egp(2000))
    expect(within(newest!).getByRole('link', { name: 'طلب الاستبدال #10490' })).toHaveAttribute('href', '/orders/track/tok-2')
    expect(within(newest!).queryByRole('button')).toBeNull()
    expect(older).toHaveTextContent(copy.exchangeStatus.declined)
    expect(section()).toHaveTextContent(copy.exchangeClosed)
  })

  it('before delivery it says when; a store that takes none shows nothing', async () => {
    serve({ state: 'not_delivered', allowed_until: null, requests: [] })
    const { unmount } = renderOrder()
    expect(await screen.findByText(copy.exchangeAfterDelivery)).toBeInTheDocument()
    unmount()
    serve({ state: 'not_applicable', allowed_until: null, requests: [] })
    renderOrder()
    await screen.findByTestId('plt-order-status')
    expect(screen.queryByRole('region', { name: copy.exchangeTitle })).toBeNull()
  })
})
