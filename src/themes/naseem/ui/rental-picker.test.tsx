import { fireEvent, render as draw, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API, http, HttpResponse, mockApi } from '@/core/test/api'
import { formatMoney } from '@/core/shared/money'
import { copy } from '../copy'
import { go } from './navigate'
import { RentalPicker } from './rental-picker'

vi.mock('./navigate', () => ({ go: vi.fn() }))

const server = mockApi()
const P = 'car-1'
const DATES = `${API}/storefront/rentals/${P}/dates`
const QUOTE = `${API}/storefront/rentals/${P}/quote`
const t = copy.ar
const terms = {
  pricing_unit: 'day' as const,
  min_units: 1,
  max_units: 14,
  check_in_time: '10:00',
  check_out_time: '10:00',
  grace_minutes: 30,
  security_deposit_amount: 200000,
  id_check: 'shown_at_pickup' as const,
}
const envelope = (data: unknown, status = 200) =>
  HttpResponse.json({ success: status < 400, message: 'ok', data, errors: null, code: null }, { status })
const egp = (minor: number) => formatMoney(minor, 'EGP', 'ar').replace(/\s+/g, ' ')
const text = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ')

let quotes: URLSearchParams[] = []
const quoteAnswer = (over: Record<string, unknown> = {}) => ({
  available: true,
  reason: null,
  units_count: 2,
  price_amount: 300000,
  breakdown: {
    pricing_unit: 'day',
    units_count: 2,
    units: [
      { date: '2026-12-28', price_amount: 150000, rule: 'base', rate_id: null },
      { date: '2026-12-29', price_amount: 150000, rule: 'base', rate_id: null },
    ],
  },
  terms,
  units: null,
  time_zone: 'Africa/Cairo',
  ...over,
})

function renderPicker(variants: { id: string; options: Record<string, string>; in_stock: boolean }[] = []) {
  return draw(
    <form id="f">
      <RentalPicker
        browser={{ apiUrl: API, store: 'demo', deviceId: null }}
        locale="ar"
        formId="f"
        productId={P}
        slug="car"
        variants={variants}
        optionKeys={variants.length ? ['size'] : []}
        optionNames={{ size: 'المقاس' }}
        terms={terms}
        currency="EGP"
        timeZone="Africa/Cairo"
        bookHref="/book"
        labels={t.rental}
      />
    </form>,
  )
}
const day = (date: string) => document.querySelector<HTMLButtonElement>(`[data-date="${date}"]`)!

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-26T08:00:00Z'))
  quotes = []
  vi.mocked(go).mockClear()
  server.use(
    http.get(DATES, ({ request }) => {
      const url = new URL(request.url)
      return envelope({
        from: url.searchParams.get('from'),
        to: url.searchParams.get('to'),
        time_zone: 'Africa/Cairo',
        dates: [
          { date: '2026-12-30', state: 'full' },
          { date: '2026-12-31', state: 'closed' },
        ],
      })
    }),
    http.get(QUOTE, ({ request }) => {
      quotes.push(new URL(request.url).searchParams)
      return envelope(quoteAnswer())
    }),
  )
})
afterEach(() => vi.useRealTimers())

describe('the rental picker', () => {
  it("the store's month: past, full and closed days cannot be picked", async () => {
    renderPicker()
    await waitFor(() => expect(day('2026-12-30')).toBeDisabled())
    expect(day('2026-12-25')).toBeDisabled()
    expect(day('2026-12-31')).toBeDisabled()
    expect(day('2026-12-26')).toBeEnabled()
    expect(day('2026-12-30')).toHaveAccessibleName(/محجوز/)
    expect(screen.getByRole('button', { name: t.rental.prevMonth })).toBeDisabled()
  })

  it('two days: priced on the store clock, the price, the deposit and the ID shown, then «book» goes with the stretch', async () => {
    renderPicker()
    await waitFor(() => expect(day('2026-12-30')).toBeDisabled())
    fireEvent.click(day('2026-12-28'))
    expect(screen.getByText(t.rental.pickEnd)).toBeInTheDocument()
    fireEvent.click(day('2026-12-29'))
    const box = await screen.findByTestId('nsm-rental-quote')
    expect(quotes[0]!.get('starts_at')).toBe('2026-12-28T10:00:00+02:00')
    expect(quotes[0]!.get('ends_at')).toBe('2026-12-29T10:00:00+02:00')
    expect(text(box.textContent)).toContain(egp(300000))
    expect(text(box.textContent)).toContain(egp(200000))
    expect(box).toHaveTextContent(t.rental.idCheck)
    fireEvent.click(screen.getByRole('button', { name: t.rental.book }))
    const url = new URL(vi.mocked(go).mock.calls[0]![0], 'http://x')
    expect(url.pathname).toBe('/book')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      product: P,
      starts: '2026-12-28T10:00:00+02:00',
      ends: '2026-12-29T10:00:00+02:00',
      from: 'car',
    })
  })

  it('a stretch the quote refuses says why, with the limits, and cannot be booked', async () => {
    server.use(http.get(QUOTE, () => envelope(quoteAnswer({ available: false, reason: 'too_long', price_amount: null, breakdown: null }))))
    renderPicker()
    await waitFor(() => expect(day('2026-12-30')).toBeDisabled())
    fireEvent.click(day('2026-12-27'))
    fireEvent.click(day('2026-12-29'))
    expect(await screen.findByRole('alert')).toHaveTextContent(`${t.rental.reasons.too_long} (من 1 لـ 14)`)
    expect(screen.getByRole('button', { name: t.rental.book })).toBeDisabled()
  })

  it('units the shopper chooses: one must be picked, and it goes with the quote and the booking', async () => {
    server.use(
      http.get(QUOTE, ({ request }) => {
        quotes.push(new URL(request.url).searchParams)
        return envelope(quoteAnswer({ units: [{ id: 'u1', public_name: { ar: 'تويوتا كورولا', en: 'Corolla' }, details: {} }] }))
      }),
    )
    renderPicker()
    await waitFor(() => expect(day('2026-12-30')).toBeDisabled())
    fireEvent.click(day('2026-12-27'))
    fireEvent.click(day('2026-12-28'))
    const unit = await screen.findByRole('radio', { name: 'تويوتا كورولا' })
    expect(screen.getByRole('button', { name: t.rental.book })).toBeDisabled()
    fireEvent.click(unit)
    await waitFor(() => expect(quotes.at(-1)!.get('unit')).toBe('u1'))
    fireEvent.click(screen.getByRole('button', { name: t.rental.book }))
    expect(new URL(vi.mocked(go).mock.calls[0]![0], 'http://x').searchParams.get('unit')).toBe('u1')
  })

  it('an option to choose first: asked, and nothing priced', async () => {
    renderPicker([{ id: 'v1', options: { size: 'كبير' }, in_stock: true }])
    await waitFor(() => expect(day('2026-12-30')).toBeDisabled())
    fireEvent.click(day('2026-12-27'))
    fireEvent.click(day('2026-12-28'))
    expect(await screen.findByText('اختار المقاس الأول.')).toBeInTheDocument()
    expect(quotes).toHaveLength(0)
    expect(within(document.body).queryByTestId('nsm-rental-quote')).toBeNull()
  })
})
