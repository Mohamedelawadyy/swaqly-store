import { fireEvent, render as draw, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CustomField } from '@/core/contract/curated'
import { readCheckoutForm } from '@/core/contract/live-extensions'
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

const DATES = `${API}/storefront/services/${SHIRT}/dates`
const STARTS = `${API}/storefront/services/${SHIRT}/availability`
/** 16:00 and 18:00 in Cairo on the 23rd, as the API lists them (UTC); 17:00 is full. */
const FOUR = '2026-12-23T14:00:00Z'
const SIX = '2026-12-23T16:00:00Z'
const startsOf = (date: string) => ({
  date,
  time_zone: 'Africa/Cairo',
  step_minutes: 60,
  starts: [
    { starts_at: FOUR, ends_at: '2026-12-23T15:00:00Z', state: 'available', resources: null },
    { starts_at: '2026-12-23T15:00:00Z', ends_at: '2026-12-23T16:00:00Z', state: 'full', resources: null },
    {
      starts_at: SIX,
      ends_at: '2026-12-23T17:00:00Z',
      state: 'available',
      resources: [
        { id: 'r-1', public_name: { ar: 'سارة', en: 'Sara' } },
        { id: 'r-2', public_name: { ar: 'ليلى', en: 'Laila' } },
      ],
    },
  ],
})
let datesAsked: URL[] = []
let startsAsked: URL[] = []

/** The first open day (the 23rd) is picked on its own: its 16:00. */
async function pickFour() {
  fireEvent.click(within(await screen.findByRole('group', { name: copy.pickHour })).getAllByRole('button')[0]!)
  // Priced again with the time before the order goes.
  await waitFor(() => expect((quoted.at(-1)!.items as Record<string, unknown>[])[0]!.booking).toEqual({ starts_at: FOUR }))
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
  datesAsked = []
  startsAsked = []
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
    http.get(DATES, ({ request }) => {
      datesAsked.push(new URL(request.url))
      return envelope({
        from: '2026-12-22',
        to: '2026-12-26',
        time_zone: 'Africa/Cairo',
        dates: [
          { date: '2026-12-22', state: 'full' },
          { date: '2026-12-23', state: 'open' },
          { date: '2026-12-24', state: 'closed' },
          { date: '2026-12-25', state: 'open' },
        ],
      })
    }),
    http.get(STARTS, ({ request }) => {
      const url = new URL(request.url)
      startsAsked.push(url)
      return envelope(startsOf(url.searchParams.get('date')!))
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
  })

  it("the store's days from today, full and closed greyed, the first open one picked and its starts loaded", async () => {
    renderBooking()
    await screen.findByRole('group', { name: copy.pickHour })
    expect(datesAsked[0]!.searchParams.get('from')).toBe('2026-12-22')
    expect(datesAsked[0]!.searchParams.get('to')).toBe('2027-01-04')
    expect(datesAsked[0]!.searchParams.get('variant')).toBe(S)
    const dayButtons = within(days()).getAllByRole('button')
    expect(dayButtons.map((b) => b.getAttribute('data-date'))).toEqual(['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'])
    expect(dayButtons.map((b) => (b as HTMLButtonElement).disabled)).toEqual([true, false, true, false])
    expect(dayButtons[1]).toHaveAttribute('aria-pressed', 'true')
    expect(startsAsked[0]!.searchParams.get('date')).toBe('2026-12-23')
    const startButtons = within(hours()).getAllByRole('button')
    expect(startButtons.map((b) => b.getAttribute('data-starts'))).toEqual([FOUR, '2026-12-23T15:00:00Z', SIX])
    expect(startButtons.map((b) => (b as HTMLButtonElement).disabled)).toEqual([false, true, false])
    expect(startButtons[1]).toHaveTextContent(copy.slotStates.full)
  })

  it('no time picked: the error, and nothing sent', async () => {
    renderBooking()
    await fillContact()
    await screen.findByRole('group', { name: copy.pickHour })
    fireEvent.click(book())
    expect(await screen.findByText(copy.chooseSlot)).toBeInTheDocument()
    expect(sent).toHaveLength(0)
  })

  it('before a time is picked, booking_required is not shown as a failure', async () => {
    server.use(
      http.post(QUOTE, () =>
        HttpResponse.json({ success: false, message: 'booking required', data: null, errors: null, code: 'booking_required' }, { status: 422 }),
      ),
    )
    renderBooking()
    await screen.findByRole('group', { name: copy.pickHour })
    await waitFor(() => expect(screen.queryByText('booking required')).not.toBeInTheDocument())
    expect(screen.queryByRole('button', { name: copy.retry })).not.toBeInTheDocument()
  })

  it('the time goes on the line exactly as listed, to the quote and the order; the notes stay the customer’s', async () => {
    renderBooking()
    await fillContact()
    fireEvent.change(screen.getByLabelText(/ملاحظات/), { target: { value: 'قص بس' } })
    fireEvent.click(within(await screen.findByRole('group', { name: copy.pickHour })).getAllByRole('button')[0]!)
    await waitFor(() => expect((quoted.at(-1)!.items as Record<string, unknown>[])[0]!.booking).toEqual({ starts_at: FOUR }))
    fireEvent.click(book())
    await waitFor(() => expect(navigated).toHaveLength(1))
    expect((sent[0]!.items as Record<string, unknown>[])[0]).toEqual({ ...LINE, booking: { starts_at: FOUR } })
    expect(sent[0]!.customer_notes).toBe('قص بس')
  })

  it('where the shopper may choose, the people free at that start, and the one chosen goes too', async () => {
    renderBooking()
    await fillContact()
    fireEvent.click(within(await screen.findByRole('group', { name: copy.pickHour })).getAllByRole('button')[2]!)
    expect(screen.getByRole('radio', { name: copy.anyResource })).toBeChecked()
    fireEvent.click(screen.getByRole('radio', { name: 'ليلى' }))
    await waitFor(() =>
      expect((quoted.at(-1)!.items as Record<string, unknown>[])[0]!.booking).toEqual({ starts_at: SIX, resource_id: 'r-2' }),
    )
    fireEvent.click(book())
    await waitFor(() => expect(navigated).toHaveLength(1))
    expect((sent[0]!.items as Record<string, unknown>[])[0]!.booking).toEqual({ starts_at: SIX, resource_id: 'r-2' })
  })

  it('another day: its starts load, and the time chosen before is let go', async () => {
    renderBooking()
    fireEvent.click(within(await screen.findByRole('group', { name: copy.pickHour })).getAllByRole('button')[0]!)
    fireEvent.click(within(days()).getAllByRole('button')[3]!)
    await waitFor(() => expect(startsAsked.at(-1)!.searchParams.get('date')).toBe('2026-12-25'))
    await waitFor(() => expect((quoted.at(-1)!.items as Record<string, unknown>[])[0]!.booking).toBeUndefined())
    const startButtons = within(await screen.findByRole('group', { name: copy.pickHour })).getAllByRole('button')
    expect(startButtons.every((b) => b.getAttribute('aria-pressed') === 'false')).toBe(true)
  })

  it('the terms before paying: free cancellation until when, the deposit, what may be kept', async () => {
    server.use(
      http.post(QUOTE, async ({ request }) => {
        const body = (await request.json()) as { items: { booking?: unknown }[] }
        quoted.push(body as unknown as Record<string, unknown>)
        const booked = !!body.items[0]?.booking
        return envelope({
          ...quoteFixture,
          booking: booked
            ? {
                state: 'booked',
                product_id: SHIRT,
                variant_id: S,
                starts_at: FOUR,
                ends_at: '2026-12-23T15:00:00Z',
                party_size: 1,
                cancel_until_hours: 12,
                free_cancel_until: '2026-12-23T02:00:00Z',
                free_cancel_state: 'open',
                late_deposit: 'keep_deposit',
                deposit: { state: 'asked', amount: 5000, amount_if_new_or_risky: 5000 },
                max_keep: { percent: 50, of_deposit_amount: 2500, of_full_payment_amount: 0 },
                rental: null,
              }
            : null,
        })
      }),
    )
    renderBooking()
    fireEvent.click(within(await screen.findByRole('group', { name: copy.pickHour })).getAllByRole('button')[0]!)
    const free = await screen.findByText(/تقدر تلغي ببلاش لحد/)
    const list = free.closest('ul')!
    expect(within(list).getAllByRole('listitem')).toHaveLength(3)
    expect(within(list).getByText(/عربون/)).toBeInTheDocument()
    expect(within(list).getByText(/٥٠٪|50٪/)).toBeInTheDocument()
  })

  it('409 booking_slot_taken: the starts load again and another time is asked for', async () => {
    server.use(
      http.post(ORDERS, async ({ request }) => {
        sent.push((await request.json()) as Record<string, unknown>)
        return HttpResponse.json(
          { success: false, message: 'taken', data: null, errors: null, code: 'booking_slot_taken' },
          { status: 409 },
        )
      }),
    )
    renderBooking()
    await fillContact()
    fireEvent.click(within(await screen.findByRole('group', { name: copy.pickHour })).getAllByRole('button')[0]!)
    await waitFor(() => expect((quoted.at(-1)!.items as Record<string, unknown>[])[0]!.booking).toEqual({ starts_at: FOUR }))
    const asked = startsAsked.length
    fireEvent.click(book())
    expect((await screen.findAllByText(copy.startTaken)).length).toBeGreaterThan(0)
    await waitFor(() => expect(startsAsked.length).toBe(asked + 1))
    const startButtons = within(await screen.findByRole('group', { name: copy.pickHour })).getAllByRole('button')
    expect(startButtons.every((b) => b.getAttribute('aria-pressed') === 'false')).toBe(true)
    expect(navigated).toHaveLength(0)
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
    await pickFour()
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
    await pickFour()
    fireEvent.click(book())
    await waitFor(() => expect(navigated).toHaveLength(1))
    expect(sent[0]!.coupon_code).toBe('SALON5')
    expect(readCoupon(window, location.host)).toBe('CART10')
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

describe('CheckoutView booking a rental', () => {
  const rentalCopy = checkoutCopy('ar', { booking: true, rental: true })
  const STRETCH = { starts_at: '2026-12-28T10:00:00+02:00', ends_at: '2026-12-30T10:00:00+02:00' }
  const RENTAL = { product_id: SHIRT, variant_id: null, quantity: 1, booking: STRETCH }
  const rentalTerms = {
    pricing_unit: 'day',
    min_units: 1,
    max_units: 14,
    check_in_time: '10:00',
    check_out_time: '10:00',
    grace_minutes: 0,
    security_deposit_amount: 200000,
    id_check: 'shown_at_pickup',
    units_count: 2,
    units: [],
  }
  const renderRental = () =>
    draw(
      <CheckoutView
        apiUrl={API}
        store="demo"
        locale="ar"
        deviceId="device-1"
        copy={rentalCopy}
        shop={baseShop}
        booking={{ line: RENTAL as unknown as typeof LINE, backHref: BACK, timeZone: 'Africa/Cairo' }}
        navigate={(url) => navigated.push(url)}
      />,
    )

  beforeEach(() => {
    server.use(
      http.post(QUOTE, async ({ request }) => {
        quoted.push((await request.json()) as Record<string, unknown>)
        const booking = {
          state: 'booked',
          product_id: SHIRT,
          variant_id: null,
          ...STRETCH,
          party_size: 1,
          cancel_until_hours: 0,
          free_cancel_until: null,
          free_cancel_state: 'not_applicable',
          late_deposit: 'not_applicable',
          deposit: { state: 'none', amount: 0, amount_if_new_or_risky: 0 },
          max_keep: { percent: 0, of_deposit_amount: 0, of_full_payment_amount: 0 },
          rental: rentalTerms,
        }
        return envelope({ ...quoteFixture, booking })
      }),
    )
  })

  it('the stretch from the product page, no day or hour to pick, and the line goes as it came', async () => {
    renderRental()
    await fillContact()
    expect(screen.queryByRole('group', { name: rentalCopy.pickDay })).toBeNull()
    expect(screen.getByTestId('plt-rental-from')).toHaveTextContent('ديسمبر')
    const section = screen.getByRole('region', { name: rentalCopy.rentalTitle })
    expect(section).toHaveTextContent('2 يوم')
    expect(section).toHaveTextContent(rentalCopy.rentalId)
    expect(within(section).getByRole('link', { name: rentalCopy.rentalChange })).toHaveAttribute('href', BACK)
    expect(quoted[0]!.items).toEqual([RENTAL])
    fireEvent.click(screen.getByRole('button', { name: rentalCopy.placeOrder }))
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]!.items).toEqual([RENTAL])
    // No appointment line in the notes: the stretch rides on the line itself.
    expect(sent[0]!.customer_notes ?? '').not.toMatch(/ميعاد|موعد/)
  })

  it('409 booking_slot_taken: the dates went, and the shopper is sent back to choose others', async () => {
    server.use(
      http.post(ORDERS, async ({ request }) => {
        sent.push((await request.json()) as Record<string, unknown>)
        return HttpResponse.json(
          { success: false, message: '', data: null, errors: { product_id: SHIRT, state: 'full', next_starts: [] }, code: 'booking_slot_taken' },
          { status: 409 },
        )
      }),
    )
    renderRental()
    await fillContact()
    fireEvent.click(screen.getByRole('button', { name: rentalCopy.placeOrder }))
    expect(await screen.findByText(rentalCopy.messages.bookingTaken)).toBeInTheDocument()
  })
})
