import { act, fireEvent, render as draw, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToString } from 'react-dom/server'
import { cartKey, couponKey, readCart } from '@/core/modules/cart'
import { checkoutHandlers } from '@/core/modules/checkout/checkout.mocks'
import { mockQuote } from '@/core/modules/checkout/mock-pricing'
import { formatMoney } from '@/core/shared/money'
import { API, http, HttpResponse, mockApi } from '@/core/test/api'
import quoteFixture from '@/core/test/fixtures/quote.demo.json'
import { CartView } from './cart-view'
import { cartCopy } from './copy'

const server = mockApi()
const QUOTE = `${API}/storefront/checkout/quote`
const SHIRT = '01a20f95-7cdb-7cb8-8b9a-68a2364ee8f2'
const S = '01a20f95-7ce1-7b7c-837f-21a10e7ab98b'
const M = '01a20f95-7ce4-734f-8e76-433d658afc0e'
const L = '01a20f95-7ce6-71eb-a4e9-c9fa2deb7ed0'
const copy = cartCopy('en')
const egp = (minor: number) => formatMoney(minor, 'EGP', 'en')
const text = (s: string) => s.replace(/\s+/g, ' ')

type Line = { product_id: string; variant_id: string | null; quantity: number; inputs?: Record<string, string | number> }
const seed = (lines: Line[], coupon?: string) => {
  localStorage.setItem(cartKey(location.host), JSON.stringify(lines))
  if (coupon) localStorage.setItem(couponKey(location.host), coupon)
}
const shirt = (variant_id: string, quantity = 1): Line => ({ product_id: SHIRT, variant_id, quantity })

/** Counts quote calls; answers like the dev mocks unless a test overrides. */
let calls: Array<{ items: Line[]; coupon_code?: string }> = []
const answer = (status: number, body: unknown) => HttpResponse.json(body as Record<string, unknown>, { status })

function renderCart({ coupons = true, maxPerItem = 0 }: { coupons?: boolean; maxPerItem?: number } = {}) {
  return draw(<CartView apiUrl={API} store="demo" locale="en" deviceId="device-1" copy={copy} coupons={coupons} maxPerItem={maxPerItem} />)
}

const summary = () => screen.getByRole('region', { name: copy.summary })
const totalText = () => text(within(summary()).getByTestId('plt-total').textContent ?? '')

beforeEach(() => {
  localStorage.clear()
  calls = []
  server.use(
    http.post(QUOTE, async ({ request }) => {
      const body = (await request.json()) as { items: Line[]; coupon_code?: string }
      calls.push(body)
      const a = mockQuote(body)
      return answer(a.status, a.body)
    }),
  )
})

describe('CartView', () => {
  it('draws the lines and the summary from the quote', async () => {
    seed([shirt(S, 2)])
    renderCart()
    expect(await screen.findByRole('heading', { name: 'قميص قطن أبيض' })).toBeInTheDocument()
    expect(screen.getByText('S')).toBeInTheDocument()
    await waitFor(() => expect(totalText()).toContain(text(egp(95000))))
    expect(text(within(summary()).getByTestId('plt-subtotal').textContent!)).toContain(text(egp(90000)))
    expect(calls[0]).toEqual({ items: [shirt(S, 2)] })
  })

  it('an empty cart says so, with a way back and no checkout', async () => {
    renderCart()
    expect(await screen.findByText(copy.empty)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: copy.backToShop })).toHaveAttribute('href', '/en')
    expect(screen.queryByText(copy.checkout)).toBeNull()
    expect(calls).toHaveLength(0)
  })

  it('+ twice quickly: one request, new quantity saved and priced', async () => {
    seed([shirt(S, 1)])
    renderCart()
    await waitFor(() => expect(totalText()).toContain(text(egp(50000))))
    const plus = screen.getByRole('button', { name: 'Increase quantity of قميص قطن أبيض' })
    fireEvent.click(plus)
    fireEvent.click(plus)
    expect(readCart(window, location.host)[0]!.quantity).toBe(3)
    await waitFor(() => expect(totalText()).toContain(text(egp(140000))))
    expect(calls).toHaveLength(2)
    expect(calls[1]!.items[0]!.quantity).toBe(3)
  })

  it('an older answer arriving last does not overwrite the newer one', async () => {
    seed([shirt(S, 1)])
    server.use(
      http.post(QUOTE, async ({ request }) => {
        const body = (await request.json()) as { items: Line[] }
        calls.push(body)
        // The 2nd request (quantity 2) is slow; the 3rd (quantity 3) answers first.
        if (calls.length === 2) await new Promise((r) => setTimeout(r, 900))
        const a = mockQuote(body)
        return answer(a.status, a.body)
      }),
    )
    renderCart()
    await waitFor(() => expect(totalText()).toContain(text(egp(50000))))
    const plus = screen.getByRole('button', { name: 'Increase quantity of قميص قطن أبيض' })
    fireEvent.click(plus)
    await waitFor(() => expect(calls).toHaveLength(2))
    fireEvent.click(plus)
    await waitFor(() => expect(totalText()).toContain(text(egp(140000))))
    await new Promise((r) => setTimeout(r, 1000))
    expect(totalText()).toContain(text(egp(140000)))
  })

  it('shows the old numbers busy while a new price is on its way', async () => {
    seed([shirt(S, 1)])
    renderCart()
    await waitFor(() => expect(totalText()).toContain(text(egp(50000))))
    fireEvent.click(screen.getByRole('button', { name: 'Increase quantity of قميص قطن أبيض' }))
    expect(summary()).toHaveAttribute('aria-busy', 'true')
    expect(totalText()).toContain(text(egp(50000)))
    await waitFor(() => expect(summary()).toHaveAttribute('aria-busy', 'false'))
  })

  it('remove takes the line out and moves focus to the next line', async () => {
    seed([shirt(S, 1), shirt(M, 1)])
    renderCart()
    await screen.findAllByRole('heading', { name: 'قميص قطن أبيض' })
    const [first] = screen.getAllByRole('button', { name: 'Remove قميص قطن أبيض from the cart' })
    fireEvent.click(first!)
    expect(readCart(window, location.host)).toEqual([shirt(M, 1)])
    await waitFor(() => expect(document.activeElement).toHaveAccessibleName('قميص قطن أبيض'))
  })

  it('re-reads when another tab changes the cart', async () => {
    seed([shirt(S, 1)])
    renderCart()
    await waitFor(() => expect(totalText()).toContain(text(egp(50000))))
    localStorage.setItem(cartKey(location.host), JSON.stringify([shirt(S, 2)]))
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: cartKey(location.host) }))
    })
    await waitFor(() => expect(totalText()).toContain(text(egp(95000))))
  })

  it('an unavailable line blocks checkout until removed', async () => {
    seed([shirt(S, 1), shirt(L, 1)])
    renderCart()
    expect(await screen.findByText(copy.unavailable)).toBeInTheDocument()
    expect(screen.getByText(copy.removeUnavailableHint)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: copy.checkout })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: copy.removeUnavailable }))
    expect(readCart(window, location.host)).toEqual([shirt(S, 1)])
    await waitFor(() => expect(screen.getByRole('link', { name: copy.checkout })).toBeInTheDocument())
  })

  it("the store's limit per order: + stops there, and says so quietly", async () => {
    seed([shirt(S, 2)])
    renderCart({ maxPerItem: 3 })
    await waitFor(() => expect(totalText()).toContain(text(egp(95000))))
    const plus = screen.getByRole('button', { name: 'Increase quantity of قميص قطن أبيض' })
    expect(screen.queryByText('The store sells up to 3 of this per order')).toBeNull()
    fireEvent.click(plus)
    expect(readCart(window, location.host)[0]!.quantity).toBe(3)
    expect(plus).toBeDisabled()
    expect(screen.getByText('The store sells up to 3 of this per order')).toBeInTheDocument()
  })

  it("a cart over the store's limit is lowered to it, saved and explained", async () => {
    seed([shirt(S, 6)])
    server.use(
      http.post(QUOTE, async ({ request }) => {
        const body = (await request.json()) as { items: Line[] }
        calls.push(body)
        if (body.items[0]!.quantity > 4)
          return answer(422, { success: false, message: 'limit', data: null, code: 'item_quantity_above_store_limit', errors: { limit: 4, items: [{ product_id: SHIRT, variant_id: S, requested: 6, available: 4 }] } })
        const a = mockQuote(body)
        return answer(a.status, a.body)
      }),
    )
    renderCart({ maxPerItem: 4 })
    expect(await screen.findByText('The store sells up to 4 of this per order')).toBeInTheDocument()
    expect(readCart(window, location.host)[0]!.quantity).toBe(4)
  })

  it('a quantity over the stock is lowered, saved and explained', async () => {
    seed([shirt(S, 50)])
    renderCart()
    expect(await screen.findByText('Only 11 available')).toBeInTheDocument()
    expect(readCart(window, location.host)[0]!.quantity).toBe(11)
    expect(screen.getByRole('status')).toHaveTextContent('Quantity reduced to 11')
  })

  it("the store's coupons off: no coupon box, and a saved code is not sent (nor forgotten)", async () => {
    seed([shirt(S, 2)], 'SAVE10')
    renderCart({ coupons: false })
    expect(await screen.findByRole('heading', { name: 'قميص قطن أبيض' })).toBeInTheDocument()
    await waitFor(() => expect(calls.length).toBeGreaterThan(0))
    expect(calls.every((c) => c.coupon_code === undefined)).toBe(true)
    expect(screen.queryByLabelText(copy.couponLabel)).toBeNull()
    expect(localStorage.getItem(couponKey(location.host))).toBe('SAVE10')
  })

  it('a good coupon is applied and saved; a bad one shows why and is not saved', async () => {
    seed([shirt(S, 2)])
    renderCart()
    await waitFor(() => expect(totalText()).toContain(text(egp(95000))))
    const input = screen.getByLabelText(copy.couponLabel)
    fireEvent.change(input, { target: { value: 'SAVE10' } })
    fireEvent.click(screen.getByRole('button', { name: copy.couponApply }))
    await waitFor(() =>
      expect(text(within(summary()).getByTestId('plt-discount').textContent!)).toContain(text(egp(9000))),
    )
    expect(localStorage.getItem(couponKey(location.host))).toBe('SAVE10')

    fireEvent.click(screen.getByRole('button', { name: copy.couponRemove }))
    await waitFor(() => expect(within(summary()).queryByTestId('plt-discount')).toBeNull())
    fireEvent.change(screen.getByLabelText(copy.couponLabel), { target: { value: 'NOPE' } })
    fireEvent.click(screen.getByRole('button', { name: copy.couponApply }))
    expect(await screen.findByText('رمز الكوبون غير موجود.')).toBeInTheDocument()
    expect(localStorage.getItem(couponKey(location.host))).toBeNull()
    expect(screen.getByLabelText(copy.couponLabel)).toHaveValue('NOPE')
  })

  it('shipping, free-shipping and minimum-order lines follow the quote', async () => {
    seed([shirt(S, 2)])
    renderCart()
    await waitFor(() =>
      expect(text(within(summary()).getByTestId('plt-shipping').textContent!)).toContain(text(egp(5000))),
    )
    expect(
      screen.getByText(`${text(egp(60000))} left for free shipping`.replace(/\s/g, ' '), { normalizer: text }),
    ).toBeInTheDocument()

    server.use(
      http.post(QUOTE, () =>
        answer(200, {
          success: true,
          message: 'ok',
          errors: null,
          code: null,
          data: {
            ...quoteFixture,
            shipping: { ...quoteFixture.shipping, basis: 'region_required' },
            min_order_remaining: { state: 'remaining', amount: 10000 },
          },
        }),
      ),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Increase quantity of قميص قطن أبيض' }))
    expect(await screen.findByText(copy.shippingLater)).toBeInTheDocument()
    expect(
      screen.getByText(`${text(egp(10000))} left to reach the minimum order`, { normalizer: text }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: copy.checkout })).toBeDisabled()
  })

  it('checkout links to /checkout when all is well', async () => {
    seed([shirt(S, 1)])
    renderCart()
    const link = await screen.findByRole('link', { name: copy.checkout })
    expect(link.getAttribute('href')).toMatch(/\/checkout$/)
  })

  it('a store winding down lists the lines and refuses checkout', async () => {
    seed([shirt(S, 1)])
    server.use(
      http.post(QUOTE, () =>
        answer(409, {
          success: false,
          message: 'winding',
          data: null,
          errors: { store_status: 'winding_down' },
          code: 'store_winding_down',
        }),
      ),
    )
    renderCart()
    expect(await screen.findByText(copy.windingDown)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: copy.checkout })).toBeDisabled()
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
  })

  it('a network failure offers a retry that works', async () => {
    seed([shirt(S, 1)])
    server.use(http.post(QUOTE, () => HttpResponse.error()))
    renderCart()
    expect(await screen.findByText(copy.failed)).toBeInTheDocument()
    server.resetHandlers(...checkoutHandlers)
    fireEvent.click(screen.getByRole('button', { name: copy.retry }))
    await waitFor(() => expect(totalText()).toContain(text(egp(50000))))
  })

  it('remove right after + (within the debounce) prices what is left, not the old snapshot', async () => {
    seed([shirt(S, 1), shirt(M, 1)])
    renderCart()
    await waitFor(() => expect(totalText()).toContain(text(egp(95000))))
    const [plusS] = screen.getAllByRole('button', { name: 'Increase quantity of قميص قطن أبيض' })
    fireEvent.click(plusS!)
    const [, removeM] = screen.getAllByRole('button', { name: 'Remove قميص قطن أبيض from the cart' })
    fireEvent.click(removeM!)
    await waitFor(() => expect(totalText()).toContain(text(egp(95000))))
    await new Promise((r) => setTimeout(r, 600))
    expect(calls.at(-1)!.items).toEqual([shirt(S, 2)])
    expect(totalText()).toContain(text(egp(95000)))
  })

  it('removing the coupon right after + keeps it removed', async () => {
    seed([shirt(S, 1)], 'SAVE10')
    renderCart()
    await screen.findByText('SAVE10', { exact: false })
    fireEvent.click(screen.getByRole('button', { name: 'Increase quantity of قميص قطن أبيض' }))
    fireEvent.click(screen.getByRole('button', { name: copy.couponRemove }))
    await new Promise((r) => setTimeout(r, 700))
    await waitFor(() => expect(summary()).toHaveAttribute('aria-busy', 'false'))
    expect(calls.at(-1)!.coupon_code).toBeUndefined()
    expect(calls.at(-1)!.items).toEqual([shirt(S, 2)])
    expect(localStorage.getItem(couponKey(location.host))).toBeNull()
  })

  it('storage that cannot even be read shows an empty cart instead of crashing', async () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    renderCart()
    expect(await screen.findByText(copy.empty)).toBeInTheDocument()
    spy.mockRestore()
  })

  it('a refused save says so and keeps the screen as it was', async () => {
    seed([shirt(S, 1)])
    renderCart()
    await waitFor(() => expect(totalText()).toContain(text(egp(50000))))
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    fireEvent.click(screen.getByRole('button', { name: 'Increase quantity of قميص قطن أبيض' }))
    expect(await screen.findByText(copy.cantSave)).toBeInTheDocument()
    expect(screen.getByLabelText('Quantity of قميص قطن أبيض')).toHaveTextContent('1')
    spy.mockRestore()
  })
})

describe('offers, codes and products bought together', () => {
  const PAIRED_SIMPLE = '01a20f95-0000-7000-8000-00000000c0de'
  const quoteData = (over: Record<string, unknown>) => ({ success: true, message: 'ok', errors: null, code: null, data: { ...quoteFixture, ...over } })
  const serve = (over: Record<string, unknown>) =>
    server.use(
      http.post(QUOTE, async ({ request }) => {
        calls.push((await request.json()) as { items: Line[]; coupon_code?: string })
        return answer(200, quoteData(over))
      }),
    )
  const cards = [
    {
      id: PAIRED_SIMPLE,
      slug: 'leather-belt',
      name: 'Leather belt',
      image: null,
      price: { amount: 25000, compare_at_amount: 30000, currency: 'EGP' },
      purchase: 'simple',
    },
    {
      id: '01a20f95-0000-7000-8000-0000000000aa',
      slug: 'cotton-socks',
      name: 'Cotton socks',
      image: null,
      price: { amount: 9000, compare_at_amount: null, currency: 'EGP' },
      purchase: 'has_variants',
    },
  ]

  it('each discount by its name, and the line an offer covers', async () => {
    seed([shirt(S, 2)])
    serve({
      items: [{ ...quoteFixture.items[0]!, offer_id: 'of-1', offer_quantity: 2, offer_discount_amount: 15000 }],
      discount_amount: 15000,
      discount_lines: [
        { source: 'offer', offer_id: 'of-1', offer_kind: 'quantity_tiers', code: '', label: { ar: '', en: 'Buy 2, save' }, label_text: 'Buy 2, save', amount: 15000, items: [] },
      ],
    })
    renderCart()
    const row = await screen.findByTestId('plt-discount')
    expect(text(row.textContent!)).toContain('Buy 2, save')
    expect(text(screen.getByText(new RegExp(copy.offerOnLine)).textContent!)).toContain(text(egp(15000)))
  })

  it('a coupon the offer beats: said why instead of «applied»', async () => {
    seed([shirt(S, 2)], 'SAVE10')
    serve({ code_state: 'not_applied', code_reason: 'minimum_after_offers', coupon_code: null })
    renderCart()
    expect(await screen.findByText(copy.codeNotUsed.minimum_after_offers.replace('{code}', 'SAVE10'), { exact: false })).toBeInTheDocument()
    expect(screen.queryByText(new RegExp(`^${copy.couponApplied}`))).toBeNull()
  })

  it('adds a product with no options in one tap, and sends one with options to its page', async () => {
    seed([shirt(S, 1)])
    serve({ frequently_bought_together: cards })
    renderCart()
    const band = await screen.findByRole('region', { name: copy.boughtTogether })
    expect(within(band).getByRole('link', { name: 'Choose an option for Cotton socks' })).toHaveAttribute('href', '/en/products/cotton-socks')
    const before = calls.length
    fireEvent.click(within(band).getByRole('button', { name: 'Add Leather belt to the cart' }))
    expect(readCart(window, location.host)).toContainEqual({ product_id: PAIRED_SIMPLE, variant_id: null, quantity: 1 })
    await waitFor(() => expect(calls.length).toBeGreaterThan(before))
    expect(calls.at(-1)!.items).toHaveLength(2)
    expect(screen.getByText('Leather belt added to the cart')).toBeInTheDocument()
  })

  it('no band while the quote lists none', async () => {
    seed([shirt(S, 1)])
    renderCart()
    await screen.findByRole('link', { name: copy.checkout })
    expect(screen.queryByRole('region', { name: copy.boughtTogether })).toBeNull()
  })
})

describe("the shopper's answers", () => {
  const answer1 = { key: 'name', label: { ar: 'الاسم', en: 'Name' }, label_text: 'Name', kind: 'text', value: 'Mona', value_label: { ar: 'Mona', en: 'Mona' }, value_text: 'Mona', extra_price_amount: 5000 }

  it('each line shows its answers and what they add', async () => {
    seed([{ ...shirt(S, 1), inputs: { name: 'Mona' } }])
    server.use(
      http.post(QUOTE, () =>
        answer(200, { success: true, message: 'ok', errors: null, code: null, data: { ...quoteFixture, items: [{ ...quoteFixture.items[0]!, quantity: 1, inputs: [answer1], inputs_extra_amount: 5000 }] } }),
      ),
    )
    renderCart()
    expect(await screen.findByText('Name:')).toBeInTheDocument()
    expect(screen.getByText('Mona')).toBeInTheDocument()
    expect(screen.getByText(`+${text(egp(5000))} per piece`, { exact: false, normalizer: text })).toBeInTheDocument()
  })

  it('refused answers: the line says which and why, is held back, and checkout waits', async () => {
    seed([{ ...shirt(S, 1), inputs: { name: 'A very long name' } }, shirt(M, 1)])
    let n = 0
    server.use(
      http.post(QUOTE, () => {
        n++
        return n === 1
          ? answer(422, { success: false, message: 'bad', data: null, code: 'product_inputs_invalid', errors: { items: [{ product_id: SHIRT, variant_id: S, key: 'name', reason: 'too_long', max_length: 10 }] } })
          : answer(200, { success: true, message: 'ok', errors: null, code: null, data: quoteFixture })
      }),
    )
    renderCart()
    expect(await screen.findByText('«name» is longer than 10 characters.')).toBeInTheDocument()
    expect(screen.getByText(copy.inputFix)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: copy.checkout })).toBeDisabled()
  })
})

describe("a daily menu's portions", () => {
  it('a line whose portions ran out today says so, and checkout waits', async () => {
    seed([shirt(S, 1), shirt(M, 1)])
    let n = 0
    server.use(
      http.post(QUOTE, () => {
        n++
        return n === 1
          ? answer(422, { success: false, message: 'gone', data: null, code: 'daily_limit_reached', errors: { date: '2026-12-26', items: [{ product_id: SHIRT, name: 'x', requested: 2, left: 0, status: 'sold_out' }] } })
          : answer(200, { success: true, message: 'ok', errors: null, code: null, data: quoteFixture })
      }),
    )
    renderCart()
    expect(await screen.findAllByText(copy.soldOutToday)).toHaveLength(2)
    expect(screen.getByRole('button', { name: copy.checkout })).toBeDisabled()
  })
})

// With JavaScript off the island never mounts: the page's <noscript> note hides this mark, so only the note shows.
it('the waiting state drawn on the server is marked for no-JS pages', () => {
  expect(renderToString(<CartView apiUrl={API} store="demo" locale="en" deviceId="device-1" copy={copy} coupons />)).toContain('data-plt-waiting')
})
