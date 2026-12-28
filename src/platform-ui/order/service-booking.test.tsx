import { fireEvent, render as draw, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { checkoutHandlers } from '@/core/modules/checkout/checkout.mocks'
import { API, http, HttpResponse, mockApi } from '@/core/test/api'
import orderFixture from '@/core/test/fixtures/order.demo.json'
import { checkoutCopy } from '../checkout/copy'
import { orderCopy } from './copy'
import { OrderView } from './order-view'

/* A service's booking on the tracking page (business-types §66.2): the facts, and cancelling by link. */

const server = mockApi()
const TRACK = `${API}/storefront/orders/track/demo-token`
const CANCEL = `${API}/storefront/orders/track/demo-token/booking/cancel`
const MOVE = `${API}/storefront/orders/track/demo-token/booking/reschedule`
const PRODUCT = '01a20f95-7cdb-7cb8-8b9a-68a2364ee8f2'
const DATES = `${API}/storefront/services/${PRODUCT}/dates`
const STARTS = `${API}/storefront/services/${PRODUCT}/availability`
const NEW = '2026-12-25T10:00:00Z'
const times = () =>
  server.use(
    http.get(DATES, () =>
      envelope({
        from: '2026-12-22',
        to: '2027-01-04',
        time_zone: 'Africa/Cairo',
        dates: [
          { date: '2026-12-24', state: 'full' },
          { date: '2026-12-25', state: 'open' },
        ],
      }),
    ),
    http.get(STARTS, ({ request }) =>
      envelope({
        date: new URL(request.url).searchParams.get('date'),
        time_zone: 'Africa/Cairo',
        step_minutes: 60,
        starts: [
          { starts_at: NEW, ends_at: '2026-12-25T11:00:00Z', state: 'available', resources: null },
          { starts_at: '2026-12-25T11:00:00Z', ends_at: '2026-12-25T12:00:00Z', state: 'full', resources: null },
        ],
      }),
    ),
  )
const startsGroup = () => screen.findByRole('group', { name: checkoutCopy('ar', { booking: true }).pickHour })
const copy = orderCopy('ar')
const envelope = (data: unknown, status = 200) =>
  HttpResponse.json({ success: status < 400, message: 'ok', data, errors: null, code: null }, { status })

const booking = (over: Record<string, unknown> = {}) => ({
  kind: 'service',
  service_name: { ar: 'قص شعر', en: 'Haircut' },
  service_name_text: 'قص شعر',
  starts_at: '2026-12-23T14:00:00Z',
  ends_at: '2026-12-23T15:00:00Z',
  time_zone: 'Africa/Cairo',
  local_date: '2026-12-23',
  local_time: '16:00',
  party_size: 2,
  state: 'booked',
  resource_public_name: { ar: 'سارة', en: 'Sara' },
  address: { line: 'شارع التحرير', city: 'القاهرة' },
  cancel_until: '2026-12-23T02:00:00Z',
  can_cancel: true,
  can_reschedule: false,
  rental: null,
  ...over,
})
const orderWith = (b: Record<string, unknown>) => ({ ...orderFixture, booking: b })
const serve = (b: Record<string, unknown>) => server.use(http.get(TRACK, () => envelope(orderWith(b))))

const renderOrder = () =>
  draw(<OrderView apiUrl={API} store="demo" locale="ar" deviceId="device-1" token="demo-token" placed={false} copy={copy} reviews={null} />)
const section = () => screen.getByRole('region', { name: 'قص شعر' })

beforeEach(() => {
  server.use(...checkoutHandlers)
})

describe('a service booking on the tracking page', () => {
  it('when, with whom, where, how many, its status, and until when it can be cancelled', async () => {
    serve(booking())
    renderOrder()
    await screen.findByRole('region', { name: 'قص شعر' })
    const card = within(section())
    expect(card.getByText(copy.bookingStatus.booked)).toBeInTheDocument()
    expect(card.getByText('سارة')).toBeInTheDocument()
    expect(card.getByText('شارع التحرير، القاهرة')).toBeInTheDocument()
    expect(card.getByText('2 أشخاص')).toBeInTheDocument()
    // 16:00 on the store's clock, not the browser's.
    expect(card.getByText(copy.bookingWhen).nextElementSibling?.textContent).toMatch(/٤|٠٤|16|١٦/)
    expect(card.getByText(/تقدر تلغي الحجز لحد/)).toBeInTheDocument()
  })

  it('cancel asks first, then answers with the order', async () => {
    serve(booking())
    let asked = 0
    server.use(
      http.post(CANCEL, () => {
        asked++
        return envelope(orderWith(booking({ state: 'cancelled_by_customer', can_cancel: false })))
      }),
    )
    renderOrder()
    await screen.findByRole('region', { name: 'قص شعر' })
    fireEvent.click(within(section()).getByRole('button', { name: copy.bookingCancel }))
    expect(asked).toBe(0)
    fireEvent.click(within(section()).getByRole('button', { name: copy.bookingCancelYes }))
    expect(await within(section()).findByText(copy.bookingCancelled)).toBeInTheDocument()
    expect(asked).toBe(1)
    expect(within(section()).getByText(copy.bookingStatus.cancelled_by_customer)).toBeInTheDocument()
    expect(within(section()).queryByRole('button', { name: copy.bookingCancel })).not.toBeInTheDocument()
  })

  it('no button unless the backend says can_cancel', async () => {
    serve(booking({ can_cancel: false }))
    renderOrder()
    await screen.findByRole('region', { name: 'قص شعر' })
    expect(within(section()).queryByRole('button', { name: copy.bookingCancel })).not.toBeInTheDocument()
  })

  it('409 booking_change_closed: says so and reads the order again', async () => {
    let reads = 0
    server.use(
      http.get(TRACK, () => {
        reads++
        return envelope(orderWith(booking(reads > 1 ? { can_cancel: false } : {})))
      }),
      http.post(CANCEL, () =>
        HttpResponse.json({ success: false, message: 'closed', data: null, errors: null, code: 'booking_change_closed' }, { status: 409 }),
      ),
    )
    renderOrder()
    await screen.findByRole('region', { name: 'قص شعر' })
    fireEvent.click(within(section()).getByRole('button', { name: copy.bookingCancel }))
    fireEvent.click(within(section()).getByRole('button', { name: copy.bookingCancelYes }))
    expect(await within(section()).findByText(copy.bookingCancelClosed)).toBeInTheDocument()
    await waitFor(() => expect(reads).toBe(2))
    await waitFor(() => expect(within(section()).queryByRole('button', { name: copy.bookingCancel })).not.toBeInTheDocument())
  })

  it('change the time: the days and starts of the same service, then the new time is sent and the order answers', async () => {
    serve(booking({ can_reschedule: true }))
    times()
    let body: unknown = null
    server.use(
      http.post(MOVE, async ({ request }) => {
        body = await request.json()
        return envelope(orderWith(booking({ starts_at: NEW, can_reschedule: true })))
      }),
    )
    renderOrder()
    await screen.findByRole('region', { name: 'قص شعر' })
    fireEvent.click(within(section()).getByRole('button', { name: copy.bookingMove }))
    const group = await startsGroup()
    const buttons = within(group).getAllByRole('button')
    expect(buttons.map((b) => (b as HTMLButtonElement).disabled)).toEqual([false, true])
    fireEvent.click(buttons[0]!)
    fireEvent.click(within(section()).getByRole('button', { name: copy.bookingMoveSave }))
    expect(await within(section()).findByText(copy.bookingMoved)).toBeInTheDocument()
    expect(body).toEqual({ starts_at: NEW })
    expect(screen.queryByRole('button', { name: copy.bookingMoveSave })).not.toBeInTheDocument()
  })

  it('no button unless the backend says can_reschedule', async () => {
    serve(booking({ can_reschedule: false }))
    renderOrder()
    await screen.findByRole('region', { name: 'قص شعر' })
    expect(within(section()).queryByRole('button', { name: copy.bookingMove })).not.toBeInTheDocument()
  })

  it('409 booking_slot_taken: the starts load again and another time is asked for', async () => {
    serve(booking({ can_reschedule: true }))
    times()
    server.use(
      http.post(MOVE, () =>
        HttpResponse.json({ success: false, message: 'taken', data: null, errors: null, code: 'booking_slot_taken' }, { status: 409 }),
      ),
    )
    renderOrder()
    await screen.findByRole('region', { name: 'قص شعر' })
    fireEvent.click(within(section()).getByRole('button', { name: copy.bookingMove }))
    fireEvent.click(within(await startsGroup()).getAllByRole('button')[0]!)
    fireEvent.click(within(section()).getByRole('button', { name: copy.bookingMoveSave }))
    expect(await within(section()).findByText(checkoutCopy('ar', { booking: true }).startTaken)).toBeInTheDocument()
    const again = within(await startsGroup()).getAllByRole('button')
    expect(again.every((b) => b.getAttribute('aria-pressed') === 'false')).toBe(true)
  })

  it('409 booking_reschedule_limit: says so, closes, and reads the order again', async () => {
    let reads = 0
    server.use(
      http.get(TRACK, () => {
        reads++
        return envelope(orderWith(booking({ can_reschedule: reads === 1 })))
      }),
      http.post(MOVE, () =>
        HttpResponse.json({ success: false, message: 'limit', data: null, errors: null, code: 'booking_reschedule_limit' }, { status: 409 }),
      ),
    )
    times()
    renderOrder()
    await screen.findByRole('region', { name: 'قص شعر' })
    fireEvent.click(within(section()).getByRole('button', { name: copy.bookingMove }))
    fireEvent.click(within(await startsGroup()).getAllByRole('button')[0]!)
    fireEvent.click(within(section()).getByRole('button', { name: copy.bookingMoveSave }))
    expect(await within(section()).findByText(copy.bookingMoveLimit)).toBeInTheDocument()
    await waitFor(() => expect(reads).toBe(2))
    await waitFor(() => expect(within(section()).queryByRole('button', { name: copy.bookingMove })).not.toBeInTheDocument())
  })
})
