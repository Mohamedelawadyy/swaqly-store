import { describe, expect, it } from 'vitest'
import type { CustomField, ShippingRegions } from '@/core/contract/curated'
import { readCheckoutForm, type CheckoutFormLive } from '@/core/contract/live-extensions'
import storeFixture from '@/core/test/fixtures/store.demo.json'
import { buildForm, mapOrderErrors, missingRequired, normalizePhone, toOrderBody, type FormField } from './form-model'

const store = storeFixture as unknown as { checkout_form: unknown; checkout_fields: CustomField[] }
const form = readCheckoutForm(store)!
const checkoutFields = store.checkout_fields

const region = (code: string, served: ShippingRegions['regions'][number]['served']) =>
  ({ code, name: { ar: code, en: code }, name_text: code, served, fee_amount: 5000 }) as ShippingRegions['regions'][number]
const flat: ShippingRegions = { country: 'EG', mode: 'flat', regions: [region('EG-C', 'flat')] }
const zones: ShippingRegions = { country: 'EG', mode: 'zones', regions: [region('EG-C', 'zone'), region('EG-SIN', 'not_served')] }

const build = (over: Partial<Parameters<typeof buildForm>[0]> = {}) =>
  buildForm({ form, checkoutFields, requiresShipping: true, regions: flat, consentLabel: 'ابعتولي العروض', ...over })
const ids = (fields: FormField[]) => fields.map((f) => f.id)
const byId = (fields: FormField[], id: string) => fields.find((f) => f.id === id)!

describe('readCheckoutForm', () => {
  it('reads the demo form', () => {
    expect(form.address_mode).toBe('structured')
    expect(form.fields.length).toBeGreaterThan(0)
    expect(form.address_parts.map((p) => p.key)).toEqual(['city', 'area', 'street', 'building', 'notes'])
  })

  it('is null for a store without a usable form', () => {
    expect(readCheckoutForm({})).toBeNull()
    expect(readCheckoutForm({ checkout_form: 'x' })).toBeNull()
    expect(readCheckoutForm({ checkout_form: { fields: [] } })).toBeNull()
    expect(readCheckoutForm(null)).toBeNull()
  })
})

describe('buildForm', () => {
  it('builds the demo form in order, without the fields the storefront does not draw', () => {
    const fields = build()
    expect(ids(fields)).toEqual([
      'name',
      'phone',
      'email',
      'marketing_consent',
      'address.city',
      'address.area',
      'address.street',
      'address.building',
      'address.notes',
      'custom.delivery_time',
      'customer_notes',
    ])
    expect(byId(fields, 'name').required).toBe(true)
    expect(byId(fields, 'phone')).toMatchObject({ required: true, input: 'tel', autoComplete: 'tel' })
    expect(byId(fields, 'email').required).toBe(false)
    expect(byId(fields, 'marketing_consent')).toMatchObject({ input: 'checkbox', required: false, label: 'ابعتولي العروض' })
    expect(byId(fields, 'address.city').required).toBe(true)
    expect(byId(fields, 'address.area').required).toBe(false)
    expect(byId(fields, 'address.street').required).toBe(true)
    expect(byId(fields, 'custom.delivery_time')).toMatchObject({ input: 'select', required: false })
    expect(byId(fields, 'custom.delivery_time').options!.map((o) => o.value)).toEqual(['morning', 'evening'])
    expect(byId(fields, 'customer_notes').input).toBe('textarea')
  })

  it('puts each field in its section', () => {
    const fields = build()
    expect(byId(fields, 'phone').section).toBe('contact')
    expect(byId(fields, 'address.street').section).toBe('address')
    expect(byId(fields, 'custom.delivery_time').section).toBe('extra')
    expect(byId(fields, 'customer_notes').section).toBe('extra')
  })

  it('leaves the address out when nothing ships', () => {
    expect(ids(build({ requiresShipping: false })).some((id) => id.startsWith('address.') || id === 'region')).toBe(false)
  })

  it('asks for the region first in a zones store, with unserved regions disabled', () => {
    const fields = build({ regions: zones })
    const list = ids(fields)
    expect(list.indexOf('region')).toBe(list.indexOf('address.city') - 1)
    const pick = byId(fields, 'region')
    expect(pick).toMatchObject({ input: 'select', required: true, section: 'address' })
    expect(pick.options).toEqual([
      { value: 'EG-C', label: 'EG-C', disabled: false },
      { value: 'EG-SIN', label: 'EG-SIN', disabled: true },
    ])
  })

  it('still builds the address parts when the address mode is not structured', () => {
    const free = { ...form, address_mode: 'free' } as CheckoutFormLive
    expect(ids(build({ form: free })).filter((id) => id.startsWith('address.'))).toHaveLength(5)
  })

  it('falls back to name, phone and address when the store sends no form', () => {
    const list = ids(build({ form: null }))
    expect(list.slice(0, 2)).toEqual(['name', 'phone'])
    expect(list).toContain('address.city')
    expect(list).toContain('address.street')
    expect(list).toContain('custom.delivery_time')
  })
})

describe('toOrderBody', () => {
  const items = [{ product_id: 'p1', variant_id: null, quantity: 2 }]

  it('maps the typed values onto the order body', () => {
    const fields = build({ regions: zones })
    const body = toOrderBody({
      fields,
      items,
      coupon: 'SAVE10',
      values: {
        name: ' منى ',
        phone: '0100 123-4567',
        email: 'mona@example.com',
        marketing_consent: true,
        region: 'EG-C',
        'address.city': 'القاهرة',
        'address.area': '',
        'address.street': 'شارع التحرير',
        'address.building': '  ',
        'custom.delivery_time': 'evening',
        customer_notes: 'اتصل قبلها',
      },
    })
    expect(body).toEqual({
      items,
      customer: { name: 'منى', phone: '01001234567', email: 'mona@example.com', marketing_consent: true },
      shipping_address: { city: 'القاهرة', street: 'شارع التحرير', region: 'EG-C' },
      custom_fields: { delivery_time: 'evening' },
      customer_notes: 'اتصل قبلها',
      payment_method: 'cod',
      coupon_code: 'SAVE10',
    })
  })

  it('leaves out what was not given, and never sends the honeypot', () => {
    const body = toOrderBody({
      fields: build(),
      items,
      coupon: null,
      values: { name: 'منى', phone: '01001234567', marketing_consent: false, 'address.city': 'x', 'address.street': 'y', website: 'spam' } as never,
    })
    expect(body).toEqual({
      items,
      customer: { name: 'منى', phone: '01001234567' },
      shipping_address: { city: 'x', street: 'y' },
      payment_method: 'cod',
    })
    expect(JSON.stringify(body)).not.toContain('website')
  })

  it('sends no address when nothing ships', () => {
    const body = toOrderBody({ fields: build({ requiresShipping: false }), items, coupon: null, values: { name: 'a', phone: '1' } })
    expect(body.shipping_address).toBeUndefined()
  })

  it('signed in: name and phone come from the account, so customer carries only what else was asked', () => {
    const fields = build({ requiresShipping: false })
    const bare = toOrderBody({ fields, items, coupon: null, signedIn: true, values: { name: 'ignored', phone: '0100' } })
    expect(bare).not.toHaveProperty('customer')
    const withMore = toOrderBody({ fields, items, coupon: null, signedIn: true, values: { email: 'a@b.co', marketing_consent: true } })
    expect(withMore.customer).toEqual({ email: 'a@b.co', marketing_consent: true })
  })
})

describe('missingRequired', () => {
  it('lists the required fields left empty or blank', () => {
    const fields = build()
    expect(missingRequired(fields, { name: '  ', phone: '0100', 'address.city': 'x' })).toEqual(['name', 'address.street'])
  })
})

describe('mapOrderErrors', () => {
  it('maps the server keys onto the form fields', () => {
    expect(
      mapOrderErrors({
        'customer.name': ['x'],
        'shipping_address.city': ['y'],
        'custom_fields.delivery_time': ['z'],
        'shipping_address.region': ['r'],
        items: ['i'],
      }),
    ).toEqual({
      byField: { name: 'x', 'address.city': 'y', 'custom.delivery_time': 'z', region: 'r' },
      general: ['i'],
    })
  })

  it('reads nothing from an answer that is not an object', () => {
    expect(mapOrderErrors(null)).toEqual({ byField: {}, general: [] })
    expect(mapOrderErrors('x')).toEqual({ byField: {}, general: [] })
  })
})

describe('normalizePhone', () => {
  it('strips spaces, dashes and parentheses', () => {
    expect(normalizePhone(' (+20) 100-123 4567 ')).toBe('+201001234567')
  })
})
