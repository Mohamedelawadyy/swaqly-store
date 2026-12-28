import { fireEvent, render as draw, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { clearSession, saveSession } from '@/core/modules/account/session.store'
import { checkoutHandlers } from '@/core/modules/checkout/checkout.mocks'
import { formatMoney } from '@/core/shared/money'
import { API, http, HttpResponse, mockApi } from '@/core/test/api'
import orderFixture from '@/core/test/fixtures/order.demo.json'
import quoteFixture from '@/core/test/fixtures/quote.demo.json'
import { orderCopy } from './copy'
import { OrderView } from './order-view'

/* Extending a rental from its tracking page (business-types §74 step 7): signed in only, a later return, its price, then a new order. */

const server = mockApi()
const TRACK = `${API}/storefront/orders/track/demo-token`
const QUOTE = `${API}/storefront/me/orders/10482/rental/extensions/quote`
const EXTEND = `${API}/storefront/me/orders/10482/rental/extensions`
const copy = orderCopy('ar')
const text = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ')
const egp = (minor: number) => text(formatMoney(minor, 'EGP', 'ar'))
const envelope = (data: unknown, status = 200) =>
  HttpResponse.json({ success: status < 400, message: 'ok', data, errors: null, code: null }, { status })
const refuse = (code: string, errors: unknown = null, status = 409) =>
  HttpResponse.json({ success: false, message: code, data: null, errors, code }, { status })

const rentalOrder = (over: Record<string, unknown> = {}) => ({
  ...orderFixture,
  booking: {
    kind: 'rental',
    service_name: { ar: 'تويوتا كورولا', en: 'Corolla' },
    service_name_text: 'تويوتا كورولا',
    starts_at: '2026-12-28T08:00:00+00:00',
    ends_at: '2026-12-30T08:00:00+00:00',
    time_zone: 'Africa/Cairo',
    local_date: null,
    local_time: null,
    party_size: 1,
    state: 'booked',
    resource_public_name: null,
    address: null,
    cancel_until: null,
    can_cancel: false,
    can_reschedule: false,
    rental: {
      role: 'first',
      pricing_unit: 'day',
      units_count: 2,
      planned_pickup_at: '2026-12-28T08:00:00+00:00',
      // 10:00 on the store's clock.
      planned_return_at: '2026-12-30T08:00:00+00:00',
      picked_up_at: '2026-12-28T08:10:00+00:00',
      handed_back_at: null,
      return_state: 'out',
      id_check: 'none',
      unit: null,
      security_deposit: null,
      ...over,
    },
  },
})
const card = () => screen.getByRole('region', { name: 'تويوتا كورولا' })
const renderOrder = () =>
  draw(<OrderView apiUrl={API} store="demo" locale="ar" deviceId="device-1" token="demo-token" placed={false} copy={copy} reviews={null} />)
const signIn = () =>
  saveSession(window, location.host, { token: 'tok', token_type: 'Bearer', expires_at: '2099-01-01T00:00:00Z', customer: { id: 'c' } as never })
const extensionQuote = (endsAt: string, total = 90000) => ({
  starts_at: '2026-12-30T08:00:00Z',
  ends_at: endsAt,
  quote: { ...quoteFixture, total_amount: total, currency: 'EGP' },
})

let quoted: URL[] = []
let sent: unknown[] = []
beforeEach(() => {
  quoted = []
  sent = []
  server.use(...checkoutHandlers)
  server.use(http.get(TRACK, () => envelope(rentalOrder())))
})
afterEach(() => clearSession(window, location.host))

async function chooseDate(date: string) {
  await screen.findByRole('region', { name: 'تويوتا كورولا' })
  fireEvent.click(await within(card()).findByRole('button', { name: copy.rentalExtend }))
  fireEvent.change(within(card()).getByLabelText(copy.rentalExtendUntil), { target: { value: date } })
}

describe('extending a rental', () => {
  it('not signed in: no button', async () => {
    renderOrder()
    await screen.findByRole('region', { name: 'تويوتا كورولا' })
    expect(within(card()).queryByRole('button', { name: copy.rentalExtend })).not.toBeInTheDocument()
  })

  it('handed back: no button', async () => {
    signIn()
    server.use(http.get(TRACK, () => envelope(rentalOrder({ handed_back_at: '2026-12-30T07:50:00+00:00', return_state: 'handed_back' }))))
    renderOrder()
    await screen.findByRole('region', { name: 'تويوتا كورولا' })
    await new Promise((r) => setTimeout(r, 50))
    expect(within(card()).queryByRole('button', { name: copy.rentalExtend })).not.toBeInTheDocument()
  })

  it('a later day keeps the return time, shows the price, and the extension is sent with that total', async () => {
    signIn()
    server.use(
      http.get(QUOTE, ({ request }) => {
        const url = new URL(request.url)
        quoted.push(url)
        return envelope(extensionQuote(url.searchParams.get('ends_at')!))
      }),
      http.post(EXTEND, async ({ request }) => {
        sent.push(await request.json())
        return envelope({ ...orderFixture, number: 10490, tracking_token: 'ext-token', due_amount: 90000 }, 201)
      }),
    )
    renderOrder()
    await chooseDate('2027-01-02')
    expect(within(card()).getByLabelText(copy.rentalExtendUntil)).toHaveAttribute('min', '2026-12-31')
    const price = await within(card()).findByTestId('plt-extension-price')
    expect(quoted[0]!.searchParams.get('ends_at')).toBe('2027-01-02T10:00:00+02:00')
    expect(text(price.textContent)).toContain(egp(90000))
    fireEvent.click(within(card()).getByRole('button', { name: copy.rentalExtendConfirm }))
    const done = await within(card()).findByRole('link', { name: /10490/ })
    expect(done).toHaveAttribute('href', expect.stringContaining('/orders/track/ext-token'))
    expect(sent[0]).toEqual({ ends_at: '2027-01-02T10:00:00+02:00', expected_total_amount: 90000 })
  })

  it('409 offers_changed: the new price is shown and asked again', async () => {
    signIn()
    server.use(
      http.get(QUOTE, ({ request }) => envelope(extensionQuote(new URL(request.url).searchParams.get('ends_at')!))),
      http.post(EXTEND, async ({ request }) => {
        sent.push(await request.json())
        return sent.length === 1
          ? refuse('offers_changed', { expected_total_amount: 90000, total_amount: 95000, quote: { ...quoteFixture, total_amount: 95000, currency: 'EGP' } })
          : envelope({ ...orderFixture, number: 10490, tracking_token: 'ext-token' }, 201)
      }),
    )
    renderOrder()
    await chooseDate('2027-01-02')
    await within(card()).findByTestId('plt-extension-price')
    fireEvent.click(within(card()).getByRole('button', { name: copy.rentalExtendConfirm }))
    expect(await within(card()).findByText(copy.rentalExtendPriceChanged)).toBeInTheDocument()
    expect(text(within(card()).getByTestId('plt-extension-price').textContent)).toContain(egp(95000))
    fireEvent.click(within(card()).getByRole('button', { name: copy.rentalExtendConfirm }))
    await within(card()).findByRole('link', { name: /10490/ })
    expect((sent[1] as { expected_total_amount: number }).expected_total_amount).toBe(95000)
  })

  it('409 rental_extension_pending: says so and the panel goes', async () => {
    signIn()
    server.use(http.get(QUOTE, () => refuse('rental_extension_pending')))
    renderOrder()
    await chooseDate('2027-01-02')
    expect(await within(card()).findByText(copy.rentalExtendPending)).toBeInTheDocument()
    expect(within(card()).queryByLabelText(copy.rentalExtendUntil)).not.toBeInTheDocument()
  })

  it('409 booking_slot_taken: pick an earlier day, the panel stays', async () => {
    signIn()
    server.use(http.get(QUOTE, () => refuse('booking_slot_taken')))
    renderOrder()
    await chooseDate('2027-01-09')
    expect(await within(card()).findByText(copy.rentalExtendTaken)).toBeInTheDocument()
    await waitFor(() => expect(within(card()).getByLabelText(copy.rentalExtendUntil)).not.toBeDisabled())
    expect(within(card()).getByRole('button', { name: copy.rentalExtendConfirm })).toBeDisabled()
  })
})
