import { fireEvent, render as draw, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { CustomField } from '@/core/contract/curated'
import { readCheckoutForm } from '@/core/contract/live-extensions'
import { cartKey } from '@/core/modules/cart'
import { checkoutHandlers } from '@/core/modules/checkout/checkout.mocks'
import { formatMoney } from '@/core/shared/money'
import { API, http, HttpResponse, mockApi } from '@/core/test/api'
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

function renderCheckout(shop: Partial<CheckoutShop> = {}) {
  return draw(
    <CheckoutView apiUrl={API} store="demo" locale="ar" deviceId="device-1" copy={copy} shop={{ ...baseShop, ...shop }} />,
  )
}

const summary = () => screen.getByRole('region', { name: copy.summary })
const confirm = () => screen.getByRole('button', { name: copy.placeOrder })

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  quoteBodies = []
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
            { code: 'EG-C', name: { ar: 'القاهرة', en: 'Cairo' }, name_text: 'القاهرة', served: 'zone', fee_amount: 6000 },
            { code: 'EG-SIN', name: { ar: 'سيناء', en: 'Sinai' }, name_text: 'سيناء', served: 'not_served', fee_amount: 0 },
          ],
        }),
      ),
    )
    answerQuotes((body) =>
      body.shipping_address?.region
        ? quoteWith({ shipping: { ...quoteFixture.shipping, basis: 'zone' }, shipping_amount: 6000, total_amount: 96000, due_amount: 96000 })
        : regionRequired,
    )
    renderCheckout()

    const region = await screen.findByLabelText(/المحافظة \/ المنطقة/)
    await waitFor(() => expect(text(within(summary()).getByTestId('plt-shipping').textContent)).toContain(copy.chooseRegion))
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

  it('restores the draft and prices the current cart', async () => {
    seedCart()
    sessionStorage.setItem(`souqly:checkout-draft:${location.host}`, JSON.stringify({ name: 'منى', 'address.city': 'الجيزة' }))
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
      expect(JSON.parse(sessionStorage.getItem(`souqly:checkout-draft:${location.host}`) ?? '{}')).toMatchObject({ name: 'أحمد' }),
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
