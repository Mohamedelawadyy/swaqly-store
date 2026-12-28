import { fireEvent, render as draw, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToString } from 'react-dom/server'
import type { CustomField } from '@/core/contract/curated'
import { readCheckoutForm } from '@/core/contract/live-extensions'
import { accountHandlers, MOCK_SESSION_TOKEN, resetAccountMocks } from '@/core/modules/account/account.mocks'
import { cartKey, readCart } from '@/core/modules/cart'
import { checkoutHandlers } from '@/core/modules/checkout/checkout.mocks'
import { mockQuote } from '@/core/modules/checkout/mock-pricing'
import { formatMoney } from '@/core/shared/money'
import { API, http, HttpResponse, mockApi } from '@/core/test/api'
import orderFixture from '@/core/test/fixtures/order.demo.json'
import quoteFixture from '@/core/test/fixtures/quote.demo.json'
import storeFixture from '@/core/test/fixtures/store.demo.json'
import { CheckoutView, type CheckoutShop } from './checkout-view'
import { checkoutCopy } from './copy'

const server = mockApi()
const QUOTE = `${API}/storefront/checkout/quote`
const REGIONS = `${API}/storefront/shipping/regions`
const SHIRT = '01a20f95-7cdb-7cb8-8b9a-68a2364ee8f2'
const S = '01a20f95-7ce1-7b7c-837f-21a10e7ab98b'
const copy = checkoutCopy('ar')
const egp = (minor: number) => formatMoney(minor, 'EGP', 'ar')
const text = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ')

const demo = storeFixture as unknown as { checkout_form: unknown; checkout_fields: CustomField[] }
const baseShop: CheckoutShop = {
  name: 'متجر النيل',
  country: 'EG',
  acceptingOrders: true,
  holiday: { stopOrders: false, until: null, message: null },
  whatsapp: '+201001234567',
  consentText: null,
  checkoutForm: readCheckoutForm(demo),
  checkoutFields: demo.checkout_fields,
  coupons: true,
}

const envelope = (data: unknown, status = 200) =>
  HttpResponse.json({ success: status < 400, message: 'ok', data, errors: null, code: null }, { status })
const quoteWith = (over: Record<string, unknown> = {}) => ({ ...quoteFixture, ...over })
const regionRequired = quoteWith({
  shipping: { ...quoteFixture.shipping, basis: 'region_required' },
  shipping_amount: 0,
  total_amount: 90000,
  due_amount: 90000,
})

const OFFER = 'offer-2-for-1'
const withOffer = (over: Record<string, unknown> = {}) =>
  quoteWith({
    items: [{ ...quoteFixture.items[0]!, offer_id: OFFER, offer_quantity: 2, offer_discount_amount: 15000 }],
    discount_amount: 15000,
    offer_discount_amount: 15000,
    offers_state: 'applied',
    discount_lines: [
      {
        source: 'offer',
        offer_id: OFFER,
        offer_kind: 'quantity_tiers',
        code: '',
        label: { ar: 'اشتري ٢ وفّر', en: 'Buy 2, save' },
        label_text: 'اشتري ٢ وفّر',
        amount: 15000,
        items: [{ product_id: SHIRT, variant_id: S, quantity: 2, amount: 15000 }],
      },
    ],
    total_amount: 80000,
    due_amount: 80000,
    ...over,
  })

const seedCart = () =>
  localStorage.setItem(cartKey(location.host), JSON.stringify([{ product_id: SHIRT, variant_id: S, quantity: 2 }]))

let quoteBodies: Array<{ shipping_address?: { region: string } }> = []
function answerQuotes(answer: (body: { shipping_address?: { region: string } }) => unknown) {
  server.use(
    http.post(QUOTE, async ({ request }) => {
      const body = (await request.json()) as { shipping_address?: { region: string } }
      quoteBodies.push(body)
      return envelope(answer(body))
    }),
  )
}

let navigated: string[] = []
function renderCheckout(shop: Partial<CheckoutShop> = {}, referral: string | null = null) {
  return draw(
    <CheckoutView
      apiUrl={API}
      store="demo"
      locale="ar"
      deviceId="device-1"
      copy={copy}
      shop={{ ...baseShop, ...shop }}
      referral={referral}
      navigate={(url) => navigated.push(url)}
    />,
  )
}

const summary = () => screen.getByRole('region', { name: copy.summary })
const confirm = () => screen.getByRole('button', { name: copy.placeOrder })

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  quoteBodies = []
  navigated = []
  server.use(...checkoutHandlers)
})

describe('CheckoutView', () => {
  it('draws the steps, the form sections, cash on delivery and the summary', async () => {
    seedCart()
    answerQuotes(() => quoteFixture)
    renderCheckout()
    await screen.findByTestId('plt-due')

    const steps = screen.getByRole('navigation', { name: copy.stepsLabel })
    expect(within(steps).getByRole('link', { name: copy.stepCart })).toHaveAttribute('href', '/cart')
    expect(within(steps).getByText(copy.stepDetails).closest('li')).toHaveAttribute('aria-current', 'step')

    for (const title of [copy.contact, copy.address, copy.extra, copy.payment]) {
      expect(screen.getByRole('heading', { name: new RegExp(title) })).toBeInTheDocument()
    }
    expect(screen.getByRole('radio', { name: new RegExp(copy.cod) })).toBeChecked()

    const box = summary()
    expect(within(box).getByText('قميص قطن أبيض')).toBeInTheDocument()
    expect(text(within(box).getByTestId('plt-subtotal').textContent)).toContain(text(egp(90000)))
    expect(text(within(box).getByTestId('plt-shipping').textContent)).toContain(text(egp(5000)))
    expect(text(within(box).getByTestId('plt-total').textContent)).toContain(text(egp(95000)))
    const due = within(box).getByTestId('plt-due')
    expect(text(due.textContent)).toContain(copy.due)
    expect(text(due.textContent)).toContain(text(egp(95000)))
    expect(confirm()).toBeEnabled()
  })

  it('hides totals while the region is required', async () => {
    seedCart()
    server.use(
      http.get(REGIONS, () =>
        envelope({
          country: 'EG',
          mode: 'zones',
          regions: [
            {
              code: 'EG-C',
              name: { ar: 'القاهرة', en: 'Cairo' },
              name_text: 'القاهرة',
              served: 'zone',
              fee_amount: 6000,
            },
            {
              code: 'EG-SIN',
              name: { ar: 'سيناء', en: 'Sinai' },
              name_text: 'سيناء',
              served: 'not_served',
              fee_amount: 0,
            },
          ],
        }),
      ),
    )
    answerQuotes((body) =>
      body.shipping_address?.region
        ? quoteWith({
            shipping: { ...quoteFixture.shipping, basis: 'zone' },
            shipping_amount: 6000,
            total_amount: 96000,
            due_amount: 96000,
          })
        : regionRequired,
    )
    renderCheckout()

    const region = await screen.findByLabelText(/المحافظة \/ المنطقة/)
    await waitFor(() =>
      expect(text(within(summary()).getByTestId('plt-shipping').textContent)).toContain(copy.chooseRegion),
    )
    expect(within(summary()).queryByTestId('plt-total')).toBeNull()
    expect(within(summary()).queryByTestId('plt-due')).toBeNull()
    expect(confirm()).toBeDisabled()
    expect(within(region).getByRole('option', { name: 'سيناء' })).toBeDisabled()

    fireEvent.change(region, { target: { value: 'EG-C' } })
    const due = await within(summary()).findByTestId('plt-due')
    expect(text(due.textContent)).toContain(text(egp(96000)))
    expect(quoteBodies.at(-1)?.shipping_address).toEqual({ region: 'EG-C' })
    expect(confirm()).toBeEnabled()
  })

  it('says when cash on delivery is not taken in the region', async () => {
    seedCart()
    answerQuotes(() => quoteWith({ shipping: { ...quoteFixture.shipping, cod: 'not_allowed' } }))
    renderCheckout()
    expect(await screen.findByText(copy.codNotAllowed)).toBeInTheDocument()
    expect(confirm()).toBeDisabled()
  })

  it('an empty cart has no form, and a link home', async () => {
    renderCheckout()
    expect(await screen.findByText(copy.empty)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: copy.backToShop })).toHaveAttribute('href', '/')
    expect(screen.queryByLabelText(/الاسم بالكامل/)).toBeNull()
  })

  it('a store not taking orders shows why instead of the form', async () => {
    seedCart()
    const { unmount } = renderCheckout({ acceptingOrders: false })
    expect(await screen.findByText(copy.closed)).toBeInTheDocument()
    expect(screen.queryByLabelText(/الاسم بالكامل/)).toBeNull()
    unmount()

    renderCheckout({ holiday: { stopOrders: true, until: '2026-12-20', message: 'راجعين بعد العيد' } })
    expect(await screen.findByText(/إجازة/)).toBeInTheDocument()
    expect(screen.getByText('راجعين بعد العيد')).toBeInTheDocument()
    expect(screen.queryByLabelText(/الاسم بالكامل/)).toBeNull()
  })

  it('below the minimum order: a message, a link to the cart, and no confirm', async () => {
    seedCart()
    answerQuotes(() => quoteWith({ min_order_remaining: { state: 'remaining', amount: 10000 } }))
    renderCheckout()
    const note = await screen.findByText(new RegExp(copy.minOrderLeft.split('{')[0]!.trim()))
    expect(note).toBeInTheDocument()
    expect(within(summary()).getByRole('link', { name: copy.backToCart })).toHaveAttribute('href', '/cart')
    expect(confirm()).toBeDisabled()
  })

  it('each discount by its name, and the line an offer covers', async () => {
    seedCart()
    answerQuotes(() => withOffer())
    renderCheckout()
    await screen.findByTestId('plt-due')
    const line = await within(summary()).findByTestId('plt-discount')
    expect(text(line.textContent)).toContain('اشتري ٢ وفّر')
    expect(text(line.textContent)).toContain(text(egp(15000)))
    expect(text(within(summary()).getByText(new RegExp(copy.offerOnLine)).textContent)).toContain(text(egp(15000)))
  })

  it('a coupon the offer beats: said why, not «applied», and left out of the order', async () => {
    seedCart()
    localStorage.setItem(`souqly:coupon:${location.host}`, 'SAVE10')
    answerQuotes(() => withOffer({ code_state: 'not_applied', code_reason: 'offers_save_more', coupon_code: null }))
    renderCheckout()
    await screen.findByTestId('plt-due')
    const note = await within(summary()).findByText(copy.codeNotUsed.offers_save_more.replace('{code}', 'SAVE10'), { exact: false })
    expect(note).toHaveTextContent('SAVE10')
    expect(within(summary()).queryByText(new RegExp(`^${copy.couponApplied}`))).toBeNull()
  })

  it('a code used instead of the offers says so', async () => {
    seedCart()
    localStorage.setItem(`souqly:coupon:${location.host}`, 'SAVE10')
    answerQuotes(() => quoteWith({ code_state: 'applied', code_reason: 'code_saves_more', coupon_code: 'SAVE10' }))
    renderCheckout()
    await screen.findByTestId('plt-due')
    expect(await within(summary()).findByText(copy.codeOverOffers)).toBeInTheDocument()
  })

  it('restores the draft and prices the current cart', async () => {
    seedCart()
    sessionStorage.setItem(
      `souqly:checkout-draft:${location.host}`,
      JSON.stringify({ name: 'منى', 'address.city': 'الجيزة' }),
    )
    answerQuotes(() => quoteFixture)
    renderCheckout()
    await screen.findByTestId('plt-due')
    expect(screen.getByLabelText(/الاسم بالكامل/)).toHaveValue('منى')
    expect(screen.getByLabelText(/المدينة/)).toHaveValue('الجيزة')
    expect(within(summary()).getByText('قميص قطن أبيض')).toBeInTheDocument()
  })

  it('saves what is typed to the draft', async () => {
    seedCart()
    answerQuotes(() => quoteFixture)
    renderCheckout()
    await screen.findByTestId('plt-due')
    fireEvent.change(screen.getByLabelText(/الاسم بالكامل/), { target: { value: 'أحمد' } })
    await waitFor(() =>
      expect(JSON.parse(sessionStorage.getItem(`souqly:checkout-draft:${location.host}`) ?? '{}')).toMatchObject({
        name: 'أحمد',
      }),
    )
  })

  it('marks required fields, and hides the honeypot from people', async () => {
    seedCart()
    answerQuotes(() => quoteFixture)
    const { container } = renderCheckout()
    await screen.findByTestId('plt-due')
    const name = screen.getByLabelText(/الاسم بالكامل/)
    expect(name).toBeRequired()
    expect(name).toHaveAttribute('aria-required', 'true')
    expect(screen.getByLabelText(/البريد الإلكتروني/)).not.toBeRequired()
    expect(screen.getByLabelText(/البريد الإلكتروني/).closest('.plt-field')?.textContent).toContain(copy.optional)
    expect(screen.getByLabelText(/رقم الموبايل/)).toHaveAttribute('type', 'tel')
    expect(screen.getByRole('checkbox', { name: /أوافق|ابعتولي/ })).not.toBeChecked()

    const trap = container.querySelector<HTMLInputElement>('input[name="website"]')
    expect(trap).not.toBeNull()
    expect(trap!.tabIndex).toBe(-1)
    expect(screen.queryByRole('textbox', { name: /website/i })).toBeNull()
  })
})

describe('placing the order', () => {
  const ORDERS = `${API}/storefront/orders`
  type Sent = { key: string | null; auth: string | null; body: Record<string, unknown> }
  let sent: Sent[] = []

  /** Records every order request; answers from the script, then like the dev mocks. */
  function answerOrders(...script: Array<(body: Record<string, unknown>) => Response | Promise<Response>>) {
    server.use(
      http.post(ORDERS, async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>
        sent.push({ key: request.headers.get('idempotency-key'), auth: request.headers.get('authorization'), body })
        const next = script[sent.length - 1]
        if (next) return next(body)
        const phone = (body.customer as { phone?: string } | undefined)?.phone
        if (phone === '01000000009' && !body.phone_verification_token) {
          return HttpResponse.json(
            {
              success: false,
              message: 'verify',
              data: null,
              errors: { phone: ['01000000009'] },
              code: 'phone_verification_required',
            },
            { status: 422 },
          )
        }
        return envelope(orderFixture, 201)
      }),
    )
  }

  async function ready(phone = '01001234567', shop: Partial<CheckoutShop> = {}) {
    seedCart()
    answerQuotes(() => quoteFixture)
    renderCheckout(shop)
    await screen.findByTestId('plt-due')
    fireEvent.change(screen.getByLabelText(/الاسم بالكامل/), { target: { value: 'منى' } })
    fireEvent.change(screen.getByLabelText(/رقم الموبايل/), { target: { value: phone } })
    fireEvent.change(screen.getByLabelText(/المدينة/), { target: { value: 'القاهرة' } })
    fireEvent.change(screen.getByLabelText(/الشارع/), { target: { value: 'شارع التحرير' } })
  }

  beforeEach(() => {
    sent = []
  })

  it('a missing field: the error under it, focus on it, and no request', async () => {
    answerOrders()
    seedCart()
    answerQuotes(() => quoteFixture)
    renderCheckout()
    await screen.findByTestId('plt-due')
    fireEvent.click(confirm())
    const name = screen.getByLabelText(/الاسم بالكامل/)
    await waitFor(() => expect(name).toHaveFocus())
    expect(name).toHaveAttribute('aria-invalid', 'true')
    expect(document.getElementById(name.getAttribute('aria-describedby')!)).toHaveTextContent(copy.requiredField)
    expect(sent).toHaveLength(0)
  })

  it('submits once while a request is in flight', async () => {
    let release!: () => void
    const held = new Promise<void>((r) => (release = r))
    answerOrders(async () => {
      await held
      return envelope(orderFixture, 201)
    })
    await ready()
    fireEvent.click(confirm())
    await waitFor(() => expect(screen.getByRole('button', { name: copy.placing })).toBeDisabled())
    fireEvent.click(screen.getByRole('button', { name: copy.placing }))
    fireEvent.submit(document.getElementById('plt-checkout-form')!)
    release()
    await waitFor(() => expect(navigated).toHaveLength(1))
    expect(sent).toHaveLength(1)
  })

  it('retries a network failure with the same key', async () => {
    answerOrders(() => HttpResponse.error())
    await ready()
    fireEvent.click(confirm())
    expect(await screen.findByText(copy.messages.network)).toBeInTheDocument()
    fireEvent.click(confirm())
    await waitFor(() => expect(navigated).toHaveLength(1))
    expect(sent).toHaveLength(2)
    expect(sent[0]!.key).toBeTruthy()
    expect(sent[1]!.key).toBe(sent[0]!.key)
  })

  it('a changed field after a failure is a new attempt with a new key', async () => {
    answerOrders(() => HttpResponse.error())
    await ready()
    fireEvent.click(confirm())
    await screen.findByText(copy.messages.network)
    fireEvent.change(screen.getByLabelText(/الشارع/), { target: { value: 'شارع قصر النيل' } })
    fireEvent.click(confirm())
    await waitFor(() => expect(sent).toHaveLength(2))
    expect(sent[1]!.key).not.toBe(sent[0]!.key)
  })

  it("the store's coupons off: a saved code goes with neither the price nor the order", async () => {
    answerOrders()
    localStorage.setItem(`souqly:coupon:${location.host}`, 'SAVE10')
    await ready('01001234567', { coupons: false })
    expect(screen.queryByLabelText(copy.couponLabel)).toBeNull()
    expect(quoteBodies.length).toBeGreaterThan(0)
    expect(quoteBodies.every((b) => !('coupon_code' in b))).toBe(true)
    fireEvent.click(confirm())
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]!.body).not.toHaveProperty('coupon_code')
  })

  it("the store's coupons off: placing the order keeps the unused code for later", async () => {
    answerOrders()
    localStorage.setItem(`souqly:coupon:${location.host}`, 'SAVE10')
    await ready('01001234567', { coupons: false })
    fireEvent.click(confirm())
    await waitFor(() => expect(navigated).toEqual(['/orders/track/demo-token?placed=1']))
    expect(readCart(window, location.host)).toEqual([])
    expect(localStorage.getItem(`souqly:coupon:${location.host}`)).toBe('SAVE10')
  })

  it('success clears the cart, coupon, draft and attempt, remembers the order and opens it', async () => {
    answerOrders()
    localStorage.setItem(`souqly:coupon:${location.host}`, 'SAVE10')
    await ready()
    fireEvent.click(confirm())
    await waitFor(() => expect(navigated).toEqual(['/orders/track/demo-token?placed=1']))
    expect(sent[0]!.body).toMatchObject({ customer: { name: 'منى', phone: '01001234567' }, payment_method: 'cod' })
    // The hidden field always goes, empty; no token while the store's bot check is off.
    expect(sent[0]!.body.website).toBe('')
    expect(sent[0]!.body).not.toHaveProperty('form_token')
    expect(readCart(window, location.host)).toEqual([])
    expect(localStorage.getItem(`souqly:coupon:${location.host}`)).toBeNull()
    expect(sessionStorage.getItem(`souqly:checkout-draft:${location.host}`)).toBeNull()
    expect(sessionStorage.getItem(`souqly:checkout-attempt:${location.host}`)).toBeNull()
    expect(JSON.parse(localStorage.getItem(`souqly:orders:${location.host}`)!)).toEqual([
      { number: 10482, tracking_token: 'demo-token', placed_at: orderFixture.placed_at },
    ])
  })

  it('asks for the phone code, then sends the same attempt with the proof', async () => {
    let codesAsked = 0
    server.use(
      http.post(`${API}/storefront/otp/request`, () => {
        codesAsked++
        return envelope({ expires_in: 300, resend_in: 60 })
      }),
    )
    answerOrders()
    await ready('01000000009')
    fireEvent.click(confirm())

    const dialog = await screen.findByRole('dialog')
    await waitFor(() => expect(codesAsked).toBe(1))
    const code = within(dialog).getByLabelText(copy.otpLabel)
    expect(code).toHaveAttribute('autocomplete', 'one-time-code')
    expect(code).toHaveAttribute('inputmode', 'numeric')

    fireEvent.change(code, { target: { value: '000000' } })
    fireEvent.click(within(dialog).getByRole('button', { name: copy.otpSubmit }))
    expect(await within(dialog).findByText('الكود غلط، فاضل 2 محاولات')).toBeInTheDocument()

    fireEvent.change(code, { target: { value: '123456' } })
    fireEvent.click(within(dialog).getByRole('button', { name: copy.otpSubmit }))
    await waitFor(() => expect(navigated).toHaveLength(1))
    expect(sent).toHaveLength(2)
    expect(sent[1]!.key).toBe(sent[0]!.key)
    expect(sent[1]!.body.phone_verification_token).toBe('proof-+201000000009')
    expect(JSON.parse(localStorage.getItem(`souqly:phone-proof:${location.host}`)!)).toMatchObject({
      token: 'proof-+201000000009',
      typed: '01000000009',
    })
  })

  it("each line's answers show in the summary and go with the quote and the order", async () => {
    answerOrders()
    localStorage.setItem(cartKey(location.host), JSON.stringify([{ product_id: SHIRT, variant_id: S, quantity: 2, inputs: { name: 'منى' } }]))
    const kept = { key: 'name', label: { ar: 'الاسم', en: 'Name' }, label_text: 'الاسم', kind: 'text', value: 'منى', value_label: { ar: 'منى', en: 'منى' }, value_text: 'منى', extra_price_amount: 0 }
    answerQuotes(() => quoteWith({ items: [{ ...quoteFixture.items[0]!, inputs: [kept] }] }))
    renderCheckout()
    await screen.findByTestId('plt-due')
    expect(within(summary()).getByText('الاسم:')).toBeInTheDocument()
    expect((quoteBodies.at(-1) as { items?: unknown[] }).items).toEqual([{ product_id: SHIRT, variant_id: S, quantity: 2, inputs: { name: 'منى' } }])
    fireEvent.change(screen.getByLabelText(/الاسم بالكامل/), { target: { value: 'منى' } })
    fireEvent.change(screen.getByLabelText(/رقم الموبايل/), { target: { value: '01001234567' } })
    fireEvent.change(screen.getByLabelText(/المدينة/), { target: { value: 'القاهرة' } })
    fireEvent.change(screen.getByLabelText(/الشارع/), { target: { value: 'شارع التحرير' } })
    fireEvent.click(confirm())
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]!.body.items).toEqual([{ product_id: SHIRT, variant_id: S, quantity: 2, inputs: { name: 'منى' } }])
  })

  it('sends the total the shopper saw', async () => {
    answerOrders()
    await ready()
    fireEvent.click(confirm())
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]!.body.expected_total_amount).toBe(quoteFixture.total_amount)
  })

  it('a coupon the quote left unused does not go with the order', async () => {
    answerOrders()
    localStorage.setItem(`souqly:coupon:${location.host}`, 'SAVE10')
    seedCart()
    answerQuotes(() => withOffer({ code_state: 'not_applied', code_reason: 'offers_save_more', coupon_code: null }))
    renderCheckout()
    await screen.findByTestId('plt-due')
    fireEvent.change(screen.getByLabelText(/الاسم بالكامل/), { target: { value: 'منى' } })
    fireEvent.change(screen.getByLabelText(/رقم الموبايل/), { target: { value: '01001234567' } })
    fireEvent.change(screen.getByLabelText(/المدينة/), { target: { value: 'القاهرة' } })
    fireEvent.change(screen.getByLabelText(/الشارع/), { target: { value: 'شارع التحرير' } })
    fireEvent.click(confirm())
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]!.body).not.toHaveProperty('coupon_code')
    expect(sent[0]!.body.expected_total_amount).toBe(80000)
  })

  it('409 offers_changed: nothing placed, the cart priced again, and the shopper told to look', async () => {
    answerOrders(() =>
      HttpResponse.json(
        { success: false, message: 'changed', data: null, errors: { quote: quoteFixture }, code: 'offers_changed' },
        { status: 409 },
      ),
    )
    await ready()
    const before = quoteBodies.length
    fireEvent.click(confirm())
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(copy.offersChanged)
    await waitFor(() => expect(quoteBodies.length).toBeGreaterThan(before))
    expect(navigated).toHaveLength(0)
    expect(confirm()).toBeEnabled()
  })

  it('402: the store is not taking orders, said without plans, and the cart stays', async () => {
    answerOrders(() =>
      HttpResponse.json(
        { success: false, message: 'Upgrade your plan', data: null, errors: null, code: 'order_limit_reached' },
        { status: 402 },
      ),
    )
    await ready()
    fireEvent.click(confirm())
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(copy.messages.closedLimit)
    expect(alert).not.toHaveTextContent(/plan/i)
    await waitFor(() => expect(alert).toHaveFocus())
    expect(localStorage.getItem(cartKey(location.host))).not.toBeNull()
    expect(navigated).toHaveLength(0)
  })

  it('with the bot check on: the token taken on opening goes with the order, the code request and the retry', async () => {
    const tokens: string[] = []
    const otp: Record<string, unknown>[] = []
    server.use(
      http.get(`${API}/storefront/checkout/form-token`, () => {
        const issued = Date.now()
        tokens.push(`ft-${tokens.length + 1}`)
        return envelope({
          form_token: tokens[tokens.length - 1],
          issued_at: new Date(issued).toISOString(),
          usable_from: new Date(issued + 200).toISOString(),
          expires_at: new Date(issued + 3_600_000).toISOString(),
          max_uses: 5,
          mode: 'on',
          min_fill_seconds: 1,
          honeypot_field: 'website',
          turnstile: 'off',
        })
      }),
      http.post(`${API}/storefront/otp/request`, async ({ request }) => {
        otp.push((await request.json()) as Record<string, unknown>)
        return envelope({ expires_in: 300, resend_in: 60 })
      }),
    )
    answerOrders(() => HttpResponse.error())
    await ready('01000000009', { botCheck: true })
    await waitFor(() => expect(tokens).toEqual(['ft-1']))
    fireEvent.click(confirm())
    await screen.findByText(copy.messages.network)
    // The retry after a dropped connection: the same token, the same key.
    fireEvent.click(confirm())
    const dialog = await screen.findByRole('dialog')
    expect(sent[0]!.body).toMatchObject({ form_token: 'ft-1', website: '' })
    expect(sent[1]!.body).toMatchObject({ form_token: 'ft-1', website: '' })
    expect(sent[1]!.key).toBe(sent[0]!.key)
    await waitFor(() => expect(otp).toEqual([{ phone: '01000000009', form_token: 'ft-1', website: '' }]))
    fireEvent.change(within(dialog).getByLabelText(copy.otpLabel), { target: { value: '123456' } })
    fireEvent.click(within(dialog).getByRole('button', { name: copy.otpSubmit }))
    await waitFor(() => expect(sent).toHaveLength(3))
    expect(sent[2]!.body).toMatchObject({ form_token: 'ft-1', website: '' })
    expect(tokens).toHaveLength(1)
  })

  it('with the bot check on: after "not accepted" the next try takes a new token', async () => {
    let n = 0
    server.use(
      http.get(`${API}/storefront/checkout/form-token`, () => {
        n += 1
        const issued = Date.now()
        return envelope({ form_token: `ft-${n}`, issued_at: new Date(issued).toISOString(), usable_from: new Date(issued).toISOString(), expires_at: new Date(issued + 3_600_000).toISOString(), max_uses: 5, mode: 'on', min_fill_seconds: 1, honeypot_field: 'website', turnstile: 'off' })
      }),
    )
    answerOrders(() =>
      HttpResponse.json({ success: false, message: 'تواصل مع المتجر', data: null, errors: null, code: 'order_not_accepted' }, { status: 422 }),
    )
    await ready('01001234567', { botCheck: true })
    fireEvent.click(confirm())
    await screen.findByText(copy.messages.notAccepted)
    fireEvent.click(confirm())
    await waitFor(() => expect(sent).toHaveLength(2))
    expect(sent.map((s) => s.body.form_token)).toEqual(['ft-1', 'ft-2'])
  })

  it('a filled honeypot sends nothing and looks busy', async () => {
    answerOrders()
    const view = await ready().then(() => document.querySelector<HTMLInputElement>('input[name="website"]')!)
    fireEvent.change(view, { target: { value: 'http://spam.example' } })
    fireEvent.click(confirm())
    expect(await screen.findByRole('button', { name: copy.placing })).toBeDisabled()
    await new Promise((r) => setTimeout(r, 50))
    expect(sent).toHaveLength(0)
  })

  it('a verified number still goes through when the browser will not save the proof', async () => {
    const setItem = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key.startsWith('souqly:phone-proof')) throw new Error('QuotaExceededError')
      setItem.call(this, key, value)
    })
    answerOrders()
    await ready('01000000009')
    fireEvent.click(confirm())
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText(copy.otpLabel), { target: { value: '123456' } })
    fireEvent.click(within(dialog).getByRole('button', { name: copy.otpSubmit }))
    await waitFor(() => expect(navigated).toHaveLength(1))
    expect(sent).toHaveLength(2)
    expect(sent[1]!.body.phone_verification_token).toBe('proof-+201000000009')
  })

  it('«change number» closes the code screen and puts the focus on the phone', async () => {
    answerOrders()
    await ready('01000000009')
    fireEvent.click(confirm())
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: copy.otpChangePhone }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(screen.getByLabelText(/رقم الموبايل/)).toHaveFocus())
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.getByLabelText(/رقم الموبايل/)).toHaveFocus()
    expect(confirm()).toBeEnabled()
  })

  it('a code checked after the screen was closed does not unlock a newer request', async () => {
    let releaseVerify!: () => void
    const verifyHeld = new Promise<void>((r) => (releaseVerify = r))
    server.use(
      http.post(`${API}/storefront/otp/verify`, async () => {
        await verifyHeld
        return envelope({
          verification_token: 't',
          expires_at: '2099-01-01T00:00:00Z',
          phone: '+201000000009',
          has_account: false,
        })
      }),
    )
    let releaseOrder!: () => void
    const orderHeld = new Promise<void>((r) => (releaseOrder = r))
    answerOrders(
      () =>
        HttpResponse.json(
          {
            success: false,
            message: 'v',
            data: null,
            errors: { phone: ['01000000009'] },
            code: 'phone_verification_required',
          },
          { status: 422 },
        ),
      async () => {
        await orderHeld
        return envelope(orderFixture, 201)
      },
    )
    await ready('01000000009')
    fireEvent.click(confirm())
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText(copy.otpLabel), { target: { value: '123456' } })
    fireEvent.click(within(dialog).getByRole('button', { name: copy.otpSubmit }))
    fireEvent.keyDown(dialog, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    fireEvent.click(confirm()) // request B: held
    await waitFor(() => expect(sent).toHaveLength(2))
    releaseVerify()
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.getByRole('button', { name: copy.placing })).toBeDisabled()
    releaseOrder()
    await waitFor(() => expect(navigated).toHaveLength(1))
    expect(sent).toHaveLength(2)
  })

  describe('signed in', () => {
    const SESSION = `souqly:session:${location.host}`
    const signIn = () =>
      localStorage.setItem(
        SESSION,
        JSON.stringify({
          token: MOCK_SESSION_TOKEN,
          token_type: 'Bearer',
          expires_at: '2099-01-01T00:00:00Z',
          customer: {
            name: 'منى سامي',
            phone: '+201001234567',
            phone_display: '+20 100 123 4567',
            email: null,
            marketing_consent: false,
            credit_balance: 0,
            points_balance: 0,
          },
        }),
      )
    const open = async () => {
      seedCart()
      answerQuotes(() => quoteFixture)
      renderCheckout()
      await screen.findByTestId('plt-due')
    }
    const saved = () => screen.getByLabelText(copy.savedAddresses) as HTMLSelectElement

    beforeEach(() => {
      resetAccountMocks()
      server.use(...accountHandlers)
      signIn()
    })

    it('no name or phone: who is ordering, the default address filled in, and the order sent with the session', async () => {
      answerOrders()
      await open()
      expect(screen.queryByLabelText(/الاسم بالكامل/)).toBeNull()
      expect(screen.queryByLabelText(/رقم الموبايل/)).toBeNull()
      expect(screen.getByRole('button', { name: copy.notYou }).parentElement).toHaveTextContent(
        copy.signedInAs.replace('{name}', 'منى سامي').replace('{phone}', '+20 100 123 4567'),
      )
      await waitFor(() => expect(screen.getByLabelText(/المدينة/)).toHaveValue('القاهرة'))
      expect(screen.getByLabelText(/الشارع/)).toHaveValue('9 شارع 233')
      expect(saved().value).toBe('addr-home')
      fireEvent.click(confirm())
      await waitFor(() => expect(navigated).toHaveLength(1))
      expect(sent[0]!.auth).toBe(`Bearer ${MOCK_SESSION_TOKEN}`)
      expect(sent[0]!.body).not.toHaveProperty('customer')
      expect(sent[0]!.body).not.toHaveProperty('phone_verification_token')
      expect(sent[0]!.body.shipping_address).toMatchObject({ city: 'القاهرة', street: '9 شارع 233' })
    })

    it('an address typed in the draft stays; a saved one fills the fields and «new address» empties them', async () => {
      sessionStorage.setItem(
        `souqly:checkout-draft:${location.host}`,
        JSON.stringify({ 'address.city': 'طنطا', 'address.street': 'شارع البحر' }),
      )
      await open()
      await screen.findByLabelText(copy.savedAddresses)
      expect(screen.getByLabelText(/المدينة/)).toHaveValue('طنطا')
      expect(saved().value).toBe('')
      fireEvent.change(saved(), { target: { value: 'addr-home' } })
      expect(screen.getByLabelText(/المدينة/)).toHaveValue('القاهرة')
      expect(screen.getByLabelText(/العمارة/)).toHaveValue('عمارة 4، الدور 3')
      fireEvent.change(saved(), { target: { value: '' } })
      expect(screen.getByLabelText(/المدينة/)).toHaveValue('')
    })

    it('«not you?» signs out and brings the name and phone back', async () => {
      await open()
      fireEvent.click(screen.getByRole('button', { name: copy.notYou }))
      expect(await screen.findByLabelText(/الاسم بالكامل/)).toBeInTheDocument()
      expect(screen.queryByLabelText(copy.savedAddresses)).toBeNull()
      expect(localStorage.getItem(SESSION)).toBeNull()
    })

    it('401: the session is cleared, the fields come back, and the sign-in link returns to checkout', async () => {
      answerOrders(() =>
        HttpResponse.json(
          { success: false, message: 'x', data: null, errors: null, code: 'unauthenticated' },
          { status: 401 },
        ),
      )
      await open()
      await waitFor(() => expect(screen.getByLabelText(/المدينة/)).toHaveValue('القاهرة'))
      fireEvent.click(confirm())
      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent(copy.sessionEnded)
      expect(within(alert).getByRole('link', { name: copy.signIn })).toHaveAttribute(
        'href',
        '/account/login?next=checkout',
      )
      expect(screen.getByLabelText(/الاسم بالكامل/)).toBeInTheDocument()
      expect(screen.getByLabelText(/المدينة/)).toHaveValue('القاهرة')
      expect(localStorage.getItem(SESSION)).toBeNull()
      expect(sent).toHaveLength(1)
      // Priced again as a guest (the signed-in total may have taken credit), then the order can go.
      await waitFor(() => expect(confirm()).toBeEnabled())
    })
  })
})

describe('a friend code and store credit', () => {
  const ORDERS = `${API}/storefront/orders`
  const SESSION = `souqly:session:${location.host}`
  type Seen = { auth: string | null; body: Record<string, unknown> }
  let quotes: Seen[] = []
  let orders: Seen[] = []
  const refCookie = () => document.cookie.split('; ').find((c) => c.startsWith('souqly_ref='))
  const flat = (t: string) => t.replace(/\s+/g, ' ')

  /** Quotes like the dev server (credit for the demo session, FRIEND50), unless the script answers first. */
  function answer(script: (seen: Seen) => Response | undefined = () => undefined) {
    server.use(
      http.post(QUOTE, async ({ request }) => {
        const seen = {
          auth: request.headers.get('authorization'),
          body: (await request.json()) as Record<string, unknown>,
        }
        quotes.push(seen)
        const scripted = script(seen)
        if (scripted) return scripted
        const a = mockQuote(seen.body as Parameters<typeof mockQuote>[0], {
          signedIn: seen.auth === 'Bearer demo-session',
        })
        return HttpResponse.json(a.body as Record<string, unknown>, { status: a.status })
      }),
      http.post(ORDERS, async ({ request }) => {
        orders.push({
          auth: request.headers.get('authorization'),
          body: (await request.json()) as Record<string, unknown>,
        })
        return envelope(orderFixture, 201)
      }),
    )
  }
  const fillGuest = () => {
    fireEvent.change(screen.getByLabelText(/الاسم بالكامل/), { target: { value: 'منى' } })
    fireEvent.change(screen.getByLabelText(/رقم الموبايل/), { target: { value: '01001234567' } })
    fireEvent.change(screen.getByLabelText(/المدينة/), { target: { value: 'القاهرة' } })
    fireEvent.change(screen.getByLabelText(/الشارع/), { target: { value: 'شارع التحرير' } })
  }
  const signIn = () =>
    localStorage.setItem(
      SESSION,
      JSON.stringify({
        token: 'demo-session',
        token_type: 'Bearer',
        expires_at: '2099-01-01T00:00:00Z',
        customer: {
          name: 'منى سامي',
          phone: '+201001234567',
          phone_display: '+20 100 123 4567',
          email: null,
          marketing_consent: false,
          credit_balance: 0,
          points_balance: 0,
        },
      }),
    )

  beforeEach(() => {
    quotes = []
    orders = []
    document.cookie = 'souqly_ref=; Max-Age=0; path=/'
    seedCart()
  })

  it('a friend code from the link: priced with it, shown, sent with the order, then forgotten', async () => {
    document.cookie = 'souqly_ref=FRIEND50; path=/'
    answer()
    renderCheckout({}, 'FRIEND50')
    await screen.findByTestId('plt-due')
    expect(quotes[0]!.body).toMatchObject({ referral_code: 'FRIEND50' })
    expect(
      within(summary()).getByText(flat(copy.friendApplied.replace('{code}', 'FRIEND50')), { exact: false }),
    ).toBeInTheDocument()
    fillGuest()
    fireEvent.click(confirm())
    await waitFor(() => expect(navigated).toHaveLength(1))
    expect(orders[0]!.body).toMatchObject({ referral_code: 'FRIEND50' })
    expect(refCookie()).toBeUndefined()
  })

  it('a refused friend code: the store says why, the code is forgotten, and the cart is priced without it', async () => {
    document.cookie = 'souqly_ref=NOPE1234; path=/'
    answer()
    renderCheckout({}, 'NOPE1234')
    await screen.findByTestId('plt-due')
    expect(within(summary()).getByText('كود الدعوة ده مش شغّال.')).toBeInTheDocument()
    expect(quotes.at(-1)!.body).not.toHaveProperty('referral_code')
    expect(refCookie()).toBeUndefined()
  })

  it("a coupon takes the friend code's place; «remove» forgets the friend code too", async () => {
    document.cookie = 'souqly_ref=FRIEND50; path=/'
    answer()
    renderCheckout({}, 'FRIEND50')
    await screen.findByTestId('plt-due')
    fireEvent.change(screen.getByLabelText(copy.couponLabel), { target: { value: 'SAVE10' } })
    fireEvent.click(screen.getByRole('button', { name: copy.couponApply }))
    expect(await within(summary()).findByText(copy.couponOverFriend)).toBeInTheDocument()
    expect(quotes.at(-1)!.body).toMatchObject({ coupon_code: 'SAVE10' })
    expect(quotes.at(-1)!.body).not.toHaveProperty('referral_code')
    expect(refCookie()).toBeUndefined()
    expect(within(summary()).queryByRole('button', { name: copy.friendRemove })).toBeNull()
  })

  it('«remove» on the friend code prices without it and forgets it', async () => {
    document.cookie = 'souqly_ref=FRIEND50; path=/'
    answer()
    renderCheckout({}, 'FRIEND50')
    await screen.findByTestId('plt-due')
    fireEvent.click(within(summary()).getByRole('button', { name: copy.friendRemove }))
    await waitFor(() => expect(quotes.at(-1)!.body).not.toHaveProperty('referral_code'))
    expect(refCookie()).toBeUndefined()
  })

  it('a guest is not offered credit; the quote goes without a session', async () => {
    answer()
    renderCheckout()
    await screen.findByTestId('plt-due')
    expect(quotes[0]!.auth).toBeNull()
    expect(screen.queryByRole('checkbox', { name: /استخدم رصيدي/ })).toBeNull()
  })

  it('signed in: the quote carries the session; «use my credit» reprices, shows the part paid, and goes with the order', async () => {
    resetAccountMocks()
    server.use(...accountHandlers)
    signIn()
    answer()
    renderCheckout()
    await screen.findByTestId('plt-due')
    await waitFor(() => expect(quotes.some((q) => q.auth === 'Bearer demo-session')).toBe(true))
    const use = await screen.findByRole('checkbox', { name: /استخدم رصيدي/ })
    expect(use).not.toBeChecked()
    fireEvent.click(use)
    await waitFor(() => expect(quotes.at(-1)!.body).toMatchObject({ use_credit: true }))
    expect(await within(summary()).findByTestId('plt-credit')).toHaveTextContent(copy.fromCredit)
    await waitFor(() => expect(screen.getByLabelText(/المدينة/)).toHaveValue('القاهرة'))
    fireEvent.click(confirm())
    await waitFor(() => expect(navigated).toHaveLength(1))
    expect(orders[0]!.body).toMatchObject({ use_credit: true })
  })

  it('the session ends while pricing with credit: priced again as a guest, the name and phone come back', async () => {
    resetAccountMocks()
    server.use(...accountHandlers)
    signIn()
    answer((seen) =>
      seen.auth
        ? HttpResponse.json(
            { success: false, message: 'x', data: null, errors: null, code: 'unauthenticated' },
            { status: 401 },
          )
        : undefined,
    )
    renderCheckout()
    expect(
      await within(await screen.findByRole('region', { name: copy.summary })).findByRole('alert'),
    ).toHaveTextContent(copy.sessionEnded)
    expect(screen.getByLabelText(/الاسم بالكامل/)).toBeInTheDocument()
    expect(quotes.at(-1)!.auth).toBeNull()
    expect(quotes.at(-1)!.body).not.toHaveProperty('use_credit')
    expect(localStorage.getItem(SESSION)).toBeNull()
  })
})

describe('delivery slots (a menu store)', () => {
  const SLOTS = `${API}/storefront/slots`
  const ORDERS = `${API}/storefront/orders`
  const slot = (from: string, to: string, state = 'available') => ({
    starts_at: `2026-12-27T${from}:00+02:00`,
    ends_at: `2026-12-27T${to}:00+02:00`,
    from,
    to,
    state,
  })
  let slotDates: string[] = []
  let orders: Record<string, unknown>[] = []
  const serveSlots = (list: ReturnType<typeof slot>[]) =>
    server.use(
      http.get(SLOTS, ({ request }) => {
        const date = new URL(request.url).searchParams.get('date')!
        slotDates.push(date)
        return envelope({ date, dates: ['2026-12-27', '2026-12-28'], slots: list })
      }),
    )
  const serveOrders = (answer?: () => Response) =>
    server.use(
      http.post(ORDERS, async ({ request }) => {
        orders.push((await request.json()) as Record<string, unknown>)
        return answer ? answer() : envelope(orderFixture, 201)
      }),
    )
  const fill = () => {
    fireEvent.change(screen.getByLabelText(/الاسم بالكامل/), { target: { value: 'منى' } })
    fireEvent.change(screen.getByLabelText(/رقم الموبايل/), { target: { value: '01001234567' } })
    fireEvent.change(screen.getByLabelText(/المدينة/), { target: { value: 'القاهرة' } })
    fireEvent.change(screen.getByLabelText(/الشارع/), { target: { value: 'شارع التحرير' } })
  }
  const slotsShop = { slots: { dates: ['2026-12-27', '2026-12-28'] } }

  beforeEach(() => {
    slotDates = []
    orders = []
  })

  it("the store's dates, the first day's slots, and the taken ones greyed with why", async () => {
    seedCart()
    answerQuotes(() => quoteFixture)
    serveSlots([slot('13:00', '14:00'), slot('14:00', '15:00', 'full'), slot('15:00', '16:00', 'too_soon')])
    renderCheckout(slotsShop)
    const times = await screen.findByRole('group', { name: copy.pickSlot })
    expect(slotDates).toEqual(['2026-12-27'])
    expect(within(screen.getByRole('group', { name: copy.pickDate })).getAllByRole('button')).toHaveLength(2)
    const buttons = within(times).getAllByRole('button')
    expect(buttons[0]).toBeEnabled()
    expect(buttons[1]).toBeDisabled()
    expect(buttons[1]).toHaveTextContent(copy.slotStates.full)
    expect(buttons[2]).toHaveTextContent(copy.slotStates.too_soon)
  })

  it('no time chosen: asked for one and nothing sent; a time goes with the quote and the order as it came', async () => {
    seedCart()
    answerQuotes(() => quoteFixture)
    serveSlots([slot('13:00', '14:00')])
    serveOrders()
    renderCheckout(slotsShop)
    await screen.findByTestId('plt-due')
    const times = await screen.findByRole('group', { name: copy.pickSlot })
    fill()
    fireEvent.click(confirm())
    expect(await screen.findByText(copy.chooseDeliveryTime)).toBeInTheDocument()
    expect(orders).toHaveLength(0)

    fireEvent.click(within(times).getByRole('button', { name: /13:00/ }))
    await waitFor(() => expect((quoteBodies.at(-1) as { slot_starts_at?: string }).slot_starts_at).toBe('2026-12-27T13:00:00+02:00'))
    await screen.findByTestId('plt-due')
    fireEvent.click(confirm())
    await waitFor(() => expect(orders).toHaveLength(1))
    expect(orders[0]!.slot_starts_at).toBe('2026-12-27T13:00:00+02:00')
  })

  it('another day loads its slots and lets the chosen time go', async () => {
    seedCart()
    answerQuotes(() => quoteFixture)
    serveSlots([slot('13:00', '14:00')])
    renderCheckout(slotsShop)
    const times = await screen.findByRole('group', { name: copy.pickSlot })
    fireEvent.click(within(times).getByRole('button', { name: /13:00/ }))
    expect(within(times).getByRole('button', { name: /13:00/ })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(within(screen.getByRole('group', { name: copy.pickDate })).getAllByRole('button')[1]!)
    await waitFor(() => expect(slotDates).toEqual(['2026-12-27', '2026-12-28']))
    const again = await screen.findByRole('group', { name: copy.pickSlot })
    expect(within(again).getByRole('button', { name: /13:00/ })).toHaveAttribute('aria-pressed', 'false')
  })

  it('409 slot_full on the order: the time is let go, the day read again, and the shopper asked for another', async () => {
    seedCart()
    answerQuotes(() => quoteFixture)
    serveSlots([slot('13:00', '14:00')])
    serveOrders(() => HttpResponse.json({ success: false, message: 'full', data: null, errors: null, code: 'slot_full' }, { status: 409 }))
    renderCheckout(slotsShop)
    await screen.findByTestId('plt-due')
    const times = await screen.findByRole('group', { name: copy.pickSlot })
    fill()
    fireEvent.click(within(times).getByRole('button', { name: /13:00/ }))
    await screen.findByTestId('plt-due')
    await waitFor(() => expect((quoteBodies.at(-1) as { slot_starts_at?: string }).slot_starts_at).toBeDefined())
    await waitFor(() => expect(confirm()).toBeEnabled())
    fireEvent.click(confirm())
    await waitFor(() => expect(orders).toHaveLength(1))
    expect((await screen.findAllByText(copy.slotGone)).length).toBeGreaterThan(0)
    await waitFor(() => expect(slotDates.length).toBe(2))
    expect(within(await screen.findByRole('group', { name: copy.pickSlot })).getByRole('button', { name: /13:00/ })).toHaveAttribute('aria-pressed', 'false')
    expect(navigated).toHaveLength(0)
  })

  it('a time refused on the quote: priced without it, the day read again, and asked for another', async () => {
    seedCart()
    answerQuotes(() => quoteFixture)
    server.use(
      http.post(QUOTE, async ({ request }) => {
        const body = (await request.json()) as { slot_starts_at?: string; shipping_address?: { region: string } }
        quoteBodies.push(body)
        return body.slot_starts_at
          ? HttpResponse.json({ success: false, message: 'closed', data: null, errors: null, code: 'slot_closed' }, { status: 409 })
          : envelope(quoteFixture)
      }),
    )
    serveSlots([slot('13:00', '14:00')])
    renderCheckout(slotsShop)
    const times = await screen.findByRole('group', { name: copy.pickSlot })
    fireEvent.click(within(times).getByRole('button', { name: /13:00/ }))
    expect(await screen.findByText(copy.slotGone)).toBeInTheDocument()
    await waitFor(() => expect(slotDates.length).toBe(2))
    expect((quoteBodies.at(-1) as { slot_starts_at?: string }).slot_starts_at).toBeUndefined()
    expect(await screen.findByTestId('plt-due')).toBeInTheDocument()
  })

  it('a cart with nothing to deliver asks for no time', async () => {
    seedCart()
    answerQuotes(() => quoteWith({ requires_shipping: false }))
    serveSlots([slot('13:00', '14:00')])
    renderCheckout(slotsShop)
    await screen.findByTestId('plt-due')
    expect(screen.queryByRole('heading', { name: new RegExp(copy.deliveryTime) })).toBeNull()
  })
})

describe('delivery and pickup methods (a zones store)', () => {
  const ORDERS = `${API}/storefront/orders`
  const SLOTS = `${API}/storefront/slots`
  const method = (id: string, kind: 'delivery' | 'express' | 'pickup', name: string, fee: number, over: Record<string, unknown> = {}) => ({
    id,
    kind,
    name: { ar: name, en: name },
    name_text: name,
    fee_amount: fee,
    free_shipping: { mode: 'none', over_amount: 0 },
    eta: { mode: 'days', min: 1, max: 2 },
    cod: 'allowed',
    pickup_point: null,
    ...over,
  })
  const HOME = method('m-home', 'delivery', 'توصيل للبيت', 5000, { free_shipping: { mode: 'over_amount', over_amount: 200000 } })
  const BRANCH = method('m-branch', 'pickup', 'استلام من الفرع', 0, {
    eta: { mode: 'none', min: 0, max: 0 },
    pickup_point: { source: 'named', name: { ar: 'فرع المعادي', en: 'Maadi' }, name_text: 'فرع المعادي', address: '٩ شارع ٢٣٣' },
  })
  const region = (code: string, name: string, methods: unknown[]) => ({
    code,
    name: { ar: name, en: name },
    name_text: name,
    served: 'zone',
    served_by: methods.length ? 'methods' : 'zone',
    fee_amount: methods.length ? null : 6000,
    free_shipping: { mode: 'none', over_amount: 0 },
    eta: null,
    cod: null,
    zone: { id: 'z1', name: null, name_text: null },
    methods,
  })
  let regionCalls = 0
  let orders: Record<string, unknown>[] = []
  const serveRegions = (cairo: unknown[], giza: unknown[] = []) =>
    server.use(
      http.get(REGIONS, () => {
        regionCalls++
        return envelope({ country: 'EG', mode: 'zones', regions: [region('EG-C', 'القاهرة', cairo), region('EG-GZ', 'الجيزة', giza)] })
      }),
    )
  type Body = { shipping_address?: { region: string }; shipping_method_id?: string; slot_starts_at?: string }
  /** Priced like the server: no region, region_required; 2+ methods and none sent, method_required; else the method's fee. */
  const priceMethods = (methods: Array<ReturnType<typeof method>>) =>
    answerQuotes((raw) => {
      const body = raw as Body
      if (!body.shipping_address?.region) return regionRequired
      const chosen = methods.find((m) => m.id === body.shipping_method_id) ?? (methods.length === 1 ? methods[0] : null)
      if (!chosen)
        return quoteWith({
          shipping: { ...quoteFixture.shipping, basis: 'method_required', method: { ...quoteFixture.shipping.method, kind: 'not_chosen' } },
          shipping_amount: 0,
        })
      return quoteWith({
        shipping: {
          ...quoteFixture.shipping,
          basis: 'zone',
          method: { id: chosen.id, kind: chosen.kind, name: chosen.name, name_text: chosen.name_text, pickup_point: chosen.pickup_point },
          cod: chosen.cod,
        },
        shipping_amount: chosen.fee_amount,
        total_amount: 90000 + chosen.fee_amount,
        due_amount: 90000 + chosen.fee_amount,
      })
    })
  const serveOrders = (answer?: () => Response) =>
    server.use(
      http.post(ORDERS, async ({ request }) => {
        orders.push((await request.json()) as Record<string, unknown>)
        return answer ? answer() : envelope(orderFixture, 201)
      }),
    )
  const fill = () => {
    fireEvent.change(screen.getByLabelText(/الاسم بالكامل/), { target: { value: 'منى' } })
    fireEvent.change(screen.getByLabelText(/رقم الموبايل/), { target: { value: '01001234567' } })
    fireEvent.change(screen.getByLabelText(/المدينة/), { target: { value: 'القاهرة' } })
    fireEvent.change(screen.getByLabelText(/الشارع/), { target: { value: 'شارع التحرير' } })
  }
  const pickRegion = async (code: string) =>
    fireEvent.change(await screen.findByLabelText(/المحافظة \/ المنطقة/), { target: { value: code } })
  const methods = () => screen.getByRole('radiogroup', { name: copy.deliveryMethod })

  beforeEach(() => {
    regionCalls = 0
    orders = []
  })

  it('the region\'s methods as cards: no fee until one is chosen, then it goes with the quote and the order', async () => {
    seedCart()
    serveRegions([HOME, BRANCH])
    priceMethods([HOME, BRANCH])
    serveOrders()
    renderCheckout()
    await pickRegion('EG-C')
    await waitFor(() => expect(text(within(summary()).getByTestId('plt-shipping').textContent)).toContain(copy.chooseMethod))
    expect(within(summary()).queryByTestId('plt-total')).toBeNull()
    expect(confirm()).toBeDisabled()

    const cards = within(methods()).getAllByRole('radio')
    expect(cards).toHaveLength(2)
    expect(text(methods().textContent)).toContain(text(egp(5000)))
    expect(text(methods().textContent)).toContain(text(egp(200000)))
    expect(methods()).toHaveTextContent('فرع المعادي — ٩ شارع ٢٣٣')

    fireEvent.click(within(methods()).getByRole('radio', { name: /استلام من الفرع/ }))
    await waitFor(() => expect((quoteBodies.at(-1) as Body).shipping_method_id).toBe('m-branch'))
    await within(summary()).findByTestId('plt-due')
    await waitFor(() => expect(confirm()).toBeEnabled())
    fill()
    fireEvent.click(confirm())
    await waitFor(() => expect(orders).toHaveLength(1))
    expect(orders[0]!.shipping_method_id).toBe('m-branch')
  })

  it('another region drops the method chosen', async () => {
    seedCart()
    serveRegions([HOME, BRANCH], [HOME, BRANCH])
    priceMethods([HOME, BRANCH])
    renderCheckout()
    await pickRegion('EG-C')
    fireEvent.click(within(methods()).getByRole('radio', { name: /توصيل للبيت/ }))
    await waitFor(() => expect((quoteBodies.at(-1) as Body).shipping_method_id).toBe('m-home'))
    await pickRegion('EG-GZ')
    await waitFor(() => expect((quoteBodies.at(-1) as Body).shipping_address).toEqual({ region: 'EG-GZ' }))
    expect((quoteBodies.at(-1) as Body).shipping_method_id).toBeUndefined()
    expect(within(methods()).getAllByRole('radio').every((r) => !(r as HTMLInputElement).checked)).toBe(true)
  })

  it('one method is shown without a choice; a zone with none shows nothing', async () => {
    seedCart()
    serveRegions([BRANCH], [])
    priceMethods([BRANCH])
    renderCheckout()
    await pickRegion('EG-C')
    expect(await screen.findByText(/فرع المعادي/)).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup', { name: copy.deliveryMethod })).toBeNull()
    await pickRegion('EG-GZ')
    await waitFor(() => expect(screen.queryByText(/فرع المعادي/)).toBeNull())
  })

  it('422 shipping_method_invalid on the order: the methods read again and the shopper asked for another', async () => {
    seedCart()
    serveRegions([HOME, BRANCH])
    priceMethods([HOME, BRANCH])
    serveOrders(() =>
      HttpResponse.json(
        { success: false, message: 'x', data: null, errors: { shipping_method_id: 'm-home', zone_id: 'z1' }, code: 'shipping_method_invalid' },
        { status: 422 },
      ),
    )
    renderCheckout()
    await pickRegion('EG-C')
    fireEvent.click(within(methods()).getByRole('radio', { name: /توصيل للبيت/ }))
    await within(summary()).findByTestId('plt-due')
    await waitFor(() => expect(confirm()).toBeEnabled())
    fill()
    fireEvent.click(confirm())
    await waitFor(() => expect(screen.getAllByText(copy.methodGone).length).toBeGreaterThan(0))
    expect(regionCalls).toBe(2)
    await waitFor(() => expect((quoteBodies.at(-1) as Body).shipping_method_id).toBeUndefined())
  })

  it('a method refused on the quote: priced without it and asked again', async () => {
    seedCart()
    serveRegions([HOME, BRANCH])
    server.use(
      http.post(QUOTE, async ({ request }) => {
        const body = (await request.json()) as Body
        quoteBodies.push(body)
        if (body.shipping_method_id)
          return HttpResponse.json(
            { success: false, message: 'x', data: null, errors: { shipping_method_id: body.shipping_method_id }, code: 'shipping_method_invalid' },
            { status: 422 },
          )
        return envelope(body.shipping_address ? quoteWith({ shipping: { ...quoteFixture.shipping, basis: 'method_required' } }) : regionRequired)
      }),
    )
    renderCheckout()
    await pickRegion('EG-C')
    fireEvent.click(within(methods()).getByRole('radio', { name: /توصيل للبيت/ }))
    expect(await screen.findByText(copy.methodGone)).toBeInTheDocument()
    expect((quoteBodies.at(-1) as Body).shipping_method_id).toBeUndefined()
    expect(confirm()).toBeDisabled()
  })

  it('a pickup takes no delivery time', async () => {
    seedCart()
    serveRegions([HOME, BRANCH])
    priceMethods([HOME, BRANCH])
    server.use(
      http.get(SLOTS, ({ request }) => {
        const date = new URL(request.url).searchParams.get('date')!
        return envelope({ date, dates: ['2026-12-27'], slots: [] })
      }),
    )
    renderCheckout({ slots: { dates: ['2026-12-27'] } })
    await pickRegion('EG-C')
    expect(screen.getByRole('heading', { name: new RegExp(copy.deliveryTime) })).toBeInTheDocument()
    fireEvent.click(within(methods()).getByRole('radio', { name: /استلام من الفرع/ }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: new RegExp(copy.deliveryTime) })).toBeNull())
  })
})

describe('regions that fail to load', () => {
  it('a zones store offers to load the governorates again instead of getting stuck', async () => {
    seedCart()
    let calls = 0
    server.use(
      http.get(REGIONS, () => {
        calls++
        return calls === 1
          ? HttpResponse.error()
          : envelope({
              country: 'EG',
              mode: 'zones',
              regions: [
                {
                  code: 'EG-C',
                  name: { ar: 'القاهرة', en: 'Cairo' },
                  name_text: 'القاهرة',
                  served: 'zone',
                  fee_amount: 6000,
                },
              ],
            })
      }),
    )
    answerQuotes(() => regionRequired)
    renderCheckout()
    fireEvent.click(await screen.findByRole('button', { name: copy.regionsRetry }))
    expect(await screen.findByLabelText(/المحافظة \/ المنطقة/)).toBeInTheDocument()
  })
})

// With JavaScript off the island never mounts: the page's <noscript> note hides this mark, so only the note shows.
it('the waiting state drawn on the server is marked for no-JS pages', () => {
  const html = renderToString(
    <CheckoutView
      apiUrl={API}
      store="demo"
      locale="ar"
      deviceId="device-1"
      copy={copy}
      shop={baseShop}
      referral={null}
      navigate={() => {}}
    />,
  )
  expect(html).toContain('data-plt-waiting')
})
