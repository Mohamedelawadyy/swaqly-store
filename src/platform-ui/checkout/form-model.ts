import type { CartLine, CustomField, CustomFieldValues, PlaceOrderInput, ShippingRegions } from '@/core/contract/curated'
import type { CheckoutFormLive } from '@/core/contract/live-extensions'
import { normalizePhone } from '@/core/modules/checkout/phone'

/*
 * The checkout form as data: which fields the store asks for (store.checkout_form + store.checkout_fields), the order
 * body built from what the shopper typed, and the server's field errors mapped back onto the fields. No React here.
 */

type AddressPart = 'city' | 'area' | 'street' | 'building' | 'notes'
export type FieldId =
  | 'name'
  | 'phone'
  | 'email'
  | 'marketing_consent'
  | 'customer_notes'
  | 'region'
  | `address.${AddressPart}`
  | `custom.${string}`

export type FormField = {
  id: FieldId
  label: string
  required: boolean
  input: 'text' | 'tel' | 'email' | 'textarea' | 'select' | 'checkbox' | 'number' | 'date'
  options?: { value: string; label: string; disabled?: boolean }[]
  autoComplete?: string
  /** The most characters it takes (booking keeps room in the notes for the appointment line). */
  maxLength?: number
  section: 'contact' | 'address' | 'extra'
}

export type FormValues = Partial<Record<FieldId, string | boolean>>

/** Labels for a store that sends no checkout_form (an older backend). The view passes them in the page's language. */
export type FallbackLabels = Record<'name' | 'phone' | 'email' | 'customer_notes' | 'region' | `address.${AddressPart}`, string>

const AR_FALLBACK: FallbackLabels = {
  name: 'الاسم بالكامل',
  phone: 'رقم الموبايل',
  email: 'البريد الإلكتروني',
  customer_notes: 'ملاحظات على الطلب',
  region: 'المحافظة',
  'address.city': 'المدينة',
  'address.area': 'المنطقة',
  'address.street': 'الشارع',
  'address.building': 'العمارة والدور والشقة',
  'address.notes': 'إرشادات للمندوب',
}

const AUTOCOMPLETE: Partial<Record<FieldId, string>> = {
  name: 'name',
  phone: 'tel',
  email: 'email',
  'address.city': 'address-level2',
  'address.area': 'address-level3',
  'address.street': 'address-line1',
  'address.building': 'address-line2',
}

const PARTS: AddressPart[] = ['city', 'area', 'street', 'building', 'notes']

export { normalizePhone }

const builtIn = (id: FieldId, label: string, required: boolean, input: FormField['input'], section: FormField['section']): FormField => {
  const field: FormField = { id, label, required, input, section }
  const auto = AUTOCOMPLETE[id]
  if (auto) field.autoComplete = auto
  return field
}

function customInput(type: CustomField['type']): FormField['input'] {
  switch (type) {
    case 'select':
    case 'multiselect':
      return 'select'
    case 'boolean':
      return 'checkbox'
    case 'textarea':
    case 'number':
    case 'date':
      return type
    default:
      return 'text'
  }
}

function customField(field: CustomField, required: boolean, label: string): FormField {
  const out: FormField = { id: `custom.${field.key}`, label, required, input: customInput(field.type), section: 'extra' }
  if (out.input === 'select') out.options = field.options.map((o) => ({ value: o.value, label: o.label_text }))
  return out
}

function addressFields(
  parts: { key: AddressPart; requirement: 'required' | 'optional' | 'hidden'; label: string }[],
  regions: ShippingRegions | null,
  regionLabel: string,
): FormField[] {
  const out: FormField[] = []
  if (regions?.mode === 'zones') {
    const pick = builtIn('region', regionLabel, true, 'select', 'address')
    pick.options = regions.regions.map((r) => ({ value: r.code, label: r.name_text, disabled: r.served === 'not_served' }))
    out.push(pick)
  }
  for (const part of parts) {
    if (part.requirement === 'hidden') continue
    const id = `address.${part.key}` as const
    out.push(builtIn(id, part.label, part.requirement === 'required', 'text', 'address'))
  }
  return out
}

export function buildForm(input: {
  form: CheckoutFormLive | null
  checkoutFields: CustomField[]
  requiresShipping: boolean
  regions: ShippingRegions | null
  consentLabel: string
  fallbackLabels?: FallbackLabels
}): FormField[] {
  const { form, checkoutFields, requiresShipping, regions, consentLabel } = input
  const labels = input.fallbackLabels ?? AR_FALLBACK
  const live = checkoutFields.filter((f) => !f.archived_at)
  const fields: FormField[] = []
  let notes: FormField | null = null

  if (form === null) {
    fields.push(
      builtIn('name', labels.name, true, 'text', 'contact'),
      builtIn('phone', labels.phone, true, 'tel', 'contact'),
      builtIn('email', labels.email, false, 'email', 'contact'),
    )
    if (requiresShipping) {
      const parts = PARTS.map((key) => ({
        key,
        requirement: key === 'city' || key === 'street' ? ('required' as const) : ('optional' as const),
        label: labels[`address.${key}`],
      }))
      fields.push(...addressFields(parts, regions, labels.region))
    }
    for (const field of live) fields.push(customField(field, field.is_required, field.label_text))
    notes = builtIn('customer_notes', labels.customer_notes, false, 'textarea', 'extra')
  } else {
    // The backend sends the entries in the order the merchant set. Built-ins the storefront does not draw yet
    // (alternate_phone, national_address, country) are left out; region is drawn with the address, and only for zones.
    for (const entry of form.fields) {
      if (entry.effective_visibility === 'hidden') continue
      if (entry.applies_to === 'shipping' && !requiresShipping) continue
      const required = entry.effective_visibility === 'required'
      if (entry.kind === 'custom') {
        const field = live.find((f) => f.key === entry.key)
        if (field) fields.push(customField(field, required, entry.label_text || field.label_text))
        continue
      }
      switch (entry.key) {
        case 'name':
          fields.push(builtIn('name', entry.label_text, true, 'text', 'contact'))
          break
        case 'phone':
          fields.push(builtIn('phone', entry.label_text, true, 'tel', 'contact'))
          break
        case 'email':
          fields.push(builtIn('email', entry.label_text, required, 'email', 'contact'))
          break
        case 'customer_notes':
          notes = builtIn('customer_notes', entry.label_text, required, 'textarea', 'extra')
          break
        case 'address': {
          const regionLabel = form.fields.find((f) => f.key === 'region')?.label_text || labels.region
          const parts = form.address_parts.map((p) => ({ key: p.key, requirement: p.requirement, label: p.label_text }))
          fields.push(...addressFields(parts, regions, regionLabel))
          break
        }
      }
    }
  }

  // Marketing consent closes the contact details; it is never required and never ticked for the shopper.
  let lastContact = -1
  fields.forEach((f, i) => {
    if (f.section === 'contact') lastContact = i
  })
  fields.splice(lastContact + 1, 0, builtIn('marketing_consent', consentLabel, false, 'checkbox', 'contact'))
  // The shopper's own note is the form's last question, wherever the merchant put it.
  if (notes) fields.push(notes)
  return fields
}

const text = (value: string | boolean | undefined): string => (typeof value === 'string' ? value.trim() : '')

export function missingRequired(fields: FormField[], values: FormValues): FieldId[] {
  return fields
    .filter((f) => f.required)
    .filter((f) => (f.input === 'checkbox' ? values[f.id] !== true : text(values[f.id]) === ''))
    .map((f) => f.id)
}

/** signedIn: the name and phone come from the account (spec 2026-12-16 §10), so customer carries only what else was asked. */
export function toOrderBody(input: {
  fields: FormField[]
  values: FormValues
  items: CartLine[]
  coupon: string | null
  signedIn?: boolean
}): PlaceOrderInput {
  const { fields, values, items, coupon, signedIn = false } = input
  const asked = new Set(fields.map((f) => f.id))
  const customer: NonNullable<PlaceOrderInput['customer']> = signedIn ? {} : { name: text(values.name), phone: normalizePhone(text(values.phone)) }
  const email = text(values.email)
  if (asked.has('email') && email) customer.email = email
  if (asked.has('marketing_consent') && values.marketing_consent === true) customer.marketing_consent = true

  const body: PlaceOrderInput = { items }
  if (Object.keys(customer).length > 0) body.customer = customer

  if (fields.some((f) => f.section === 'address')) {
    const address: Record<string, string> = {}
    for (const part of PARTS) {
      const value = text(values[`address.${part}`])
      if (asked.has(`address.${part}`) && value) address[part] = value
    }
    const region = text(values.region)
    if (asked.has('region') && region) address.region = region
    body.shipping_address = address as unknown as PlaceOrderInput['shipping_address']
  }

  const custom: CustomFieldValues = {}
  for (const field of fields) {
    if (!field.id.startsWith('custom.')) continue
    const key = field.id.slice('custom.'.length)
    const value = values[field.id]
    if (field.input === 'checkbox') {
      if (typeof value === 'boolean') custom[key] = value
      continue
    }
    const typed = text(value)
    if (typed === '') continue
    custom[key] = field.input === 'number' && Number.isFinite(Number(typed)) ? Number(typed) : typed
  }
  if (Object.keys(custom).length > 0) body.custom_fields = custom

  const notes = text(values.customer_notes)
  if (asked.has('customer_notes') && notes) body.customer_notes = notes
  body.payment_method = 'cod'
  if (coupon) body.coupon_code = coupon
  return body
}

/** The server's error keys (customer.name, shipping_address.city, custom_fields.x …) as form fields; the rest is general. */
export function mapOrderErrors(errors: unknown): { byField: Partial<Record<FieldId, string>>; general: string[] } {
  const byField: Partial<Record<FieldId, string>> = {}
  const general: string[] = []
  if (typeof errors !== 'object' || errors === null || Array.isArray(errors)) return { byField, general }
  for (const [key, raw] of Object.entries(errors as Record<string, unknown>)) {
    const message = Array.isArray(raw) ? raw.find((m): m is string => typeof m === 'string') : typeof raw === 'string' ? raw : undefined
    if (!message) continue
    const id = fieldFor(key)
    if (id && byField[id] === undefined) byField[id] = message
    else if (!id) general.push(message)
  }
  return { byField, general }
}

function fieldFor(key: string): FieldId | null {
  const [head, rest] = [key.split('.')[0], key.split('.').slice(1).join('.')]
  if (head === 'customer' && (rest === 'name' || rest === 'phone' || rest === 'email' || rest === 'marketing_consent')) return rest
  if (head === 'phone') return 'phone'
  if (head === 'customer_notes') return 'customer_notes'
  if (head === 'shipping_address') {
    if (rest === 'region') return 'region'
    if ((PARTS as string[]).includes(rest)) return `address.${rest as AddressPart}`
  }
  if (head === 'custom_fields' && rest) return `custom.${rest}`
  return null
}
