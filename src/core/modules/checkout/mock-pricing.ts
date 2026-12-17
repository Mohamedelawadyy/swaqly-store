import type { CartLine, StorefrontRender } from '../../contract'
import productRender from '@/core/test/fixtures/render-product.demo.json' with { type: 'json' }
import quoteFixture from '@/core/test/fixtures/quote.demo.json' with { type: 'json' }

/*
 * The fake quote the dev server, the unit tests and the e2e tests share (no MSW here, so Playwright can use it too).
 * Prices the demo products; SAVE10 is 10% off; the failures mirror the live answers of 14 Dec 2026.
 */

const render = productRender as unknown as StorefrontRender
const SOLD_OUT_VARIANT = '01a20f95-7ce6-71eb-a4e9-c9fa2deb7ed0'
const STOCK = 11
const SHIPPING = 5000
const FREE_SHIPPING_FROM = 150000
/** The demo shopper's store credit (rewards.mocks.ts) and the one friend code the mocks take. */
export const MOCK_CREDIT = 24000
export const MOCK_FRIEND_CODE = 'FRIEND50'
const FRIEND_DISCOUNT = 5000

type Priceable = {
  id: string
  name: string
  price: { amount: number }
  variants: { id: string; options: Record<string, string>; price_amount: number }[]
}

function catalog(): Map<string, Priceable> {
  const all = [render.entity, ...Object.values(render.data.products)] as unknown as Priceable[]
  return new Map(all.map((p) => [p.id, p]))
}

const failure = (code: string, message: string, errors: unknown) => ({
  status: 422,
  body: { success: false, message, data: null, errors, code },
})

/** signedIn: the request carried the demo session (credit_balance comes back, use_credit takes from it). */
export function mockQuote(
  body: { items: CartLine[]; coupon_code?: string | null; use_credit?: boolean; referral_code?: string | null },
  options: { signedIn?: boolean } = {},
): { status: number; body: unknown } {
  const products = catalog()
  if (!Array.isArray(body.items) || body.items.length === 0) {
    return failure('validation_failed', 'حقل المنتجات مطلوب.', { items: ['حقل المنتجات مطلوب.'] })
  }
  const gone = body.items.filter((l) => !products.has(l.product_id)).map((l) => l.product_id)
  if (gone.length) return failure('product_unavailable', 'بعض المنتجات لم تعد متاحة.', { product_ids: gone })

  const missing = body.items.find((l) => !l.variant_id && products.get(l.product_id)!.variants.length > 0)
  if (missing) {
    const name = products.get(missing.product_id)!.name
    return failure('variant_required', `اختر أحد الخيارات للمنتج «${name}».`, { product_id: missing.product_id })
  }

  const short = body.items
    .filter((l) => l.variant_id === SOLD_OUT_VARIANT || l.quantity > STOCK)
    .map((l) => ({
      product_id: l.product_id,
      variant_id: l.variant_id ?? null,
      name: products.get(l.product_id)!.name,
      requested: l.quantity,
      available: l.variant_id === SOLD_OUT_VARIANT ? 0 : STOCK,
    }))
  if (short.length) return failure('out_of_stock', 'بعض المنتجات لا يتوفر منها مخزون كافٍ.', { items: short })

  const coupon = body.coupon_code?.trim() || null
  if (coupon && coupon !== 'SAVE10') return failure('coupon_invalid', 'رمز الكوبون غير موجود.', { reason: 'not_found' })
  const friend = body.referral_code?.trim() || null
  if (friend && (friend !== MOCK_FRIEND_CODE || coupon)) return failure('referral_invalid', 'كود الدعوة ده مش شغّال.', null)
  if (body.use_credit && !options.signedIn) return failure('credit_requires_account', 'سجّل الدخول عشان تستخدم رصيدك.', null)

  const items = body.items.map((l) => {
    const product = products.get(l.product_id)!
    const variant = product.variants.find((v) => v.id === l.variant_id)
    const unit = variant?.price_amount ?? product.price.amount
    return {
      ...quoteFixture.items[0],
      product_id: l.product_id,
      variant_id: l.variant_id ?? null,
      name: product.name,
      options: variant?.options ?? {},
      image: null,
      unit_amount: unit,
      quantity: l.quantity,
      total_amount: unit * l.quantity,
    }
  })
  const subtotal = items.reduce((sum, i) => sum + i.total_amount, 0)
  const discount = coupon ? Math.round(subtotal / 10) : friend ? Math.min(FRIEND_DISCOUNT, subtotal) : 0
  const left = Math.max(0, FREE_SHIPPING_FROM - (subtotal - discount))
  const shipping = left === 0 ? 0 : SHIPPING
  const total = subtotal - discount + shipping
  const credit = body.use_credit ? Math.min(MOCK_CREDIT, total) : 0
  return {
    status: 200,
    body: {
      success: true,
      message: 'تم بنجاح.',
      errors: null,
      code: null,
      data: {
        ...quoteFixture,
        items,
        subtotal_amount: subtotal,
        discount_amount: discount,
        shipping_amount: shipping,
        normal_shipping_amount: shipping,
        total_amount: total,
        due_amount: total - credit,
        credit_amount: credit,
        credit_balance: options.signedIn ? MOCK_CREDIT : null,
        referral_code: friend,
        coupon_code: coupon,
        free_shipping_remaining: left > 0 ? { state: 'remaining', amount: left } : { state: 'reached', amount: 0 },
      },
    },
  }
}
