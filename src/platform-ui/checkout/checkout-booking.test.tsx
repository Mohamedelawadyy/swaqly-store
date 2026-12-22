import { fireEvent, render as draw, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CustomField } from '@/core/contract/curated'
import { readCheckoutForm, type CheckoutFormLive } from '@/core/contract/live-extensions'
import { cartKey, readCoupon, saveCoupon } from '@/core/modules/cart'
import { checkoutHandlers } from '@/core/modules/checkout/checkout.mocks'
import { readDraft, saveDraft } from '@/core/modules/checkout'
import { API, http, HttpResponse, mockApi } from '@/core/test/api'
import orderFixture from '@/core/test/fixtures/order.demo.json'
import quoteFixture from '@/core/test/fixtures/quote.demo.json'
import storeFixture from '@/core/test/fixtures/store.demo.json'
import { CheckoutView, type CheckoutShop } from './checkout-view'
import { checkoutCopy } from './copy'

/* The checkout in booking mode (spec 2026-12-22 services booking): one service from the address, a day and an hour. */

const server = mockApi()
const QUOTE = `${API}/storefront/checkout/quote`
const ORDERS = `${API}/storefront/orders`
const SHIRT = '01a20f95-7cdb-7cb8-8b9a-68a2364ee8f2'
const S = '01a20f95-7ce1-7b7c-837f-21a10e7ab98b'
const OTHER = '01a20f95-0000-7000-8000-000000000001'
const copy = checkoutCopy('ar', { booking: true })

const demo = storeFixture as unknown as { checkout_form: unknown; checkout_fields: CustomField[] }
const form = readCheckoutForm(demo)!
const baseShop: CheckoutShop = {
  name: 'متجر النيل',
  country: 'EG',
  acceptingOrders: true,
  holiday: { stopOrders: false, until: null, message: null },
  whatsapp: null,
  consentText: null,
  checkoutForm: form,
  checkoutFields: demo.checkout_fields,
  coupons: true,
}

/** The demo form with the notes field set to a visibility. */
const notesAs = (visibility: 'hidden' | 'required'): CheckoutFormLive => ({
  ...form,
  fields: form.fields.map((f) =>
    f.key === 'customer_notes' ? { ...f, visibility, effective_visibility: visibility, required: visibility === 'required' } : f,
  ),
})

const envelope = (data: unknown, status = 200) =>
  HttpResponse.json({ success: status < 400, message: 'ok', data, errors: null, code: null }, { status })

let sent: Record<string, unknown>[] = []
let quoted: Record<string, unknown>[] = []
let navigated: string[] = []

const LINE = { product_id: SHIRT, variant_id: S, quantity: 1 }
const BACK = '/products/white-cotton-shirt'

function renderBooking(shop: Partial<CheckoutShop> = {}, line: typeof LINE | null = LINE) {
  return draw(
    <CheckoutView
      apiUrl={API}
      store="demo"
      locale="ar"
      deviceId="device-1"
      copy={copy}
      shop={{ ...baseShop, ...shop }}
      booking={{ line, backHref: BACK, timeZone: 'Africa/Cairo' }}
      navigate={(url) => navigated.push(url)}
    />,
  )
}

async function fillContact() {
  await screen.findByTestId('plt-due')
  fireEvent.change(screen.getByLabelText(/الاسم بالكامل/), { target: { value: 'منى' } })
  fireEvent.change(screen.getByLabelText(/رقم الموبايل/), { target: { value: '01001234567' } })
  fireEvent.change(screen.getByLabelText(/المدينة/), { target: { value: 'القاهرة' } })
  fireEvent.change(screen.getByLabelText(/الشارع/), { target: { value: 'شارع التحرير' } })
}

const days = () => screen.getByRole('group', { name: copy.pickDay })
const hours = () => screen.getByRole('group', { name: copy.pickHour })
const book = () => screen.getByRole('button', { name: copy.placeOrder })

/** The second day (tomorrow) and its 16:00. */
function pickTomorrowAt4() {
  fireEvent.click(within(days()).getAllByRole('button')[1]!)
  const four = within(hours())
    .getAllByRole('button')
    .find((b) => b.getAttribute('data-hour') === '16')!
  fireEvent.click(four)
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  // 10:30 in Cairo on 22 Dec.
  vi.setSystemTime(new Date('2026-12-22T08:30:00Z'))
  localStorage.clear()
  sessionStorage.clear()
  sent = []
  quoted = []
  navigated = []
  server.use(...checkoutHandlers)
  // Prepended, so these answer first.
  server.use(
    http.post(QUOTE, async ({ request }) => {
      quoted.push((await request.json()) as Record<string, unknown>)
      return envelope(quoteFixture)
    }),
    http.post(ORDERS, async ({ request }) => {
      sent.push((await request.json()) as Record<string, unknown>)
      return envelope(orderFixture, 201)
    }),
  )
})

afterEach(() => {
  vi.useRealTimers()
})

describe('CheckoutView booking', () => {
  it('prices the one service from the address, never the cart', async () => {
    localStorage.setItem(cartKey(location.host), JSON.stringify([{ product_id: OTHER, variant_id: null, quantity: 3 }]))
    renderBooking()
    await screen.findByTestId('plt-due')
    expect(quoted[0]!.items).toEqual([LINE])
    expect(screen.getByRole('heading', { level: 1, name: copy.title })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: copy.stepCart })).toBeNull()
  })

  it('14 days from today, today without the hours that started, the first day picked', async () => {
    renderBooking()
    await screen.findByTestId('plt-due')
    const dayButtons = within(days()).getAllByRole('button')
    expect(dayButtons).toHaveLength(14)
    expect(dayButtons[0]).toHaveAttribute('aria-pressed', 'true')
    const hourButtons = within(hours()).getAllByRole('button')
    expect(hourButtons.map((b) => b.getAttribute('data-hour'))).toEqual(['11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21'])
    expect(hourButtons.every((b) => b.getAttribute('aria-pressed') === 'false')).toBe(true)
  })

  it('no hour picked: the error, and nothing sent', async () => {
    renderBooking()
    await fillContact()
    fireEvent.click(book())
    expect(await screen.findByText(copy.chooseSlot)).toBeInTheDocument()
    await waitFor(() => expect(within(hours()).getAllByRole('button')[0]).toHaveFocus())
    expect(sent).toHaveLength(0)
  })

  it('the appointment goes first in the notes, then what the customer typed', async () => {
    renderBooking()
    await fillContact()
    pickTomorrowAt4()
    fireEvent.change(screen.getByLabelText(/ملاحظات/), { target: { value: 'قص وسشوار' } })
    fireEvent.click(book())
    await waitFor(() => expect(sent).toHaveLength(1))
    const notes = String(sent[0]!.customer_notes)
    expect(notes).toMatch(/^الميعاد: .+\(2026-12-23 16:00\)\nقص وسشوار$/)
    expect(sent[0]!.items).toEqual([LINE])
    await waitFor(() => expect(navigated).toHaveLength(1))
  })

  it('a store that hides the notes field still gets the appointment', async () => {
    renderBooking({ checkoutForm: notesAs('hidden') })
    await fillContact()
    pickTomorrowAt4()
    fireEvent.click(book())
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(String(sent[0]!.customer_notes)).toMatch(/^الميعاد: .+\(2026-12-23 16:00\)$/)
  })

  it('a required notes field does not block: the appointment fills it', async () => {
    renderBooking({ checkoutForm: notesAs('required') })
    await fillContact()
    pickTomorrowAt4()
    fireEvent.click(book())
    await waitFor(() => expect(sent).toHaveLength(1))
  })

  it('the notes box leaves room for the appointment line', async () => {
    renderBooking()
    await screen.findByTestId('plt-due')
    const max = Number(screen.getByLabelText(/ملاحظات/).getAttribute('maxlength'))
    expect(max).toBeGreaterThan(900)
    expect(max).toBeLessThan(1000)
  })

  it('the cart and the cart draft note stay as they were', async () => {
    const cart = JSON.stringify([{ product_id: OTHER, variant_id: null, quantity: 3 }])
    localStorage.setItem(cartKey(location.host), cart)
    saveDraft(window, location.host, { customer_notes: 'سيبه عند البواب', name: 'منى' })
    renderBooking()
    await screen.findByTestId('plt-due')
    expect(screen.getByLabelText(/ملاحظات/)).toHaveValue('')
    expect(screen.getByLabelText(/الاسم بالكامل/)).toHaveValue('منى')
    await fillContact()
    fireEvent.change(screen.getByLabelText(/ملاحظات/), { target: { value: 'قص' } })
    await new Promise((r) => setTimeout(r, 400))
    expect(readDraft(window, location.host)?.customer_notes).toBe('سيبه عند البواب')
    pickTomorrowAt4()
    fireEvent.click(book())
    await waitFor(() => expect(navigated).toHaveLength(1))
    expect(localStorage.getItem(cartKey(location.host))).toBe(cart)
  })

  it("the cart's saved coupon is neither used nor changed by a booking", async () => {
    saveCoupon(window, location.host, 'CART10')
    renderBooking()
    await fillContact()
    expect(quoted[0]!.coupon_code ?? null).toBeNull()
    fireEvent.change(screen.getByLabelText(copy.couponLabel), { target: { value: 'SALON5' } })
    fireEvent.click(screen.getByRole('button', { name: copy.couponApply }))
    await waitFor(() => expect(quoted.at(-1)!.coupon_code).toBe('SALON5'))
    expect(readCoupon(window, location.host)).toBe('CART10')
    pickTomorrowAt4()
    fireEvent.click(book())
    await waitFor(() => expect(navigated).toHaveLength(1))
    expect(sent[0]!.coupon_code).toBe('SALON5')
    expect(readCoupon(window, location.host)).toBe('CART10')
  })

  it('an hour that started while the page was open is not sent', async () => {
    renderBooking()
    await fillContact()
    const eleven = within(hours())
      .getAllByRole('button')
      .find((b) => b.getAttribute('data-hour') === '11')!
    fireEvent.click(eleven)
    // 11:20 in Cairo: 11:00 is gone.
    vi.setSystemTime(new Date('2026-12-22T09:20:00Z'))
    fireEvent.click(book())
    expect(await screen.findByText(copy.chooseSlot)).toBeInTheDocument()
    expect(sent).toHaveLength(0)
    const left = within(hours()).getAllByRole('button')
    expect(left[0]).toHaveAttribute('data-hour', '12')
    expect(left.every((b) => b.getAttribute('aria-pressed') === 'false')).toBe(true)
  })

  it('no service in the address: say so, with a way home', async () => {
    renderBooking({}, null)
    expect(await screen.findByText(copy.noService)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: copy.backToShop })).toHaveAttribute('href', '/')
    expect(quoted).toHaveLength(0)
  })

  it('a service the store no longer offers: back to the service, not the cart', async () => {
    server.use(
      http.post(QUOTE, () =>
        HttpResponse.json(
          { success: false, message: 'gone', data: null, errors: { product_ids: [SHIRT] }, code: 'product_unavailable' },
          { status: 422 },
        ),
      ),
    )
    renderBooking()
    const back = await screen.findByRole('link', { name: copy.backToCart })
    expect(back).toHaveAttribute('href', BACK)
  })
})
