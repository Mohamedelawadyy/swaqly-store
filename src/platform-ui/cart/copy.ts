import type { Locale } from '@/core/shared/i18n'
import { INPUT_WORDS, type InputWords } from '../line-inputs'
import { OFFER_WORDS, type OfferWords } from '../offers'

/** The cart page's words. Templates: {n} a number, {amount} money, {name} a product name, {store} the store. */
export interface CartCopy extends OfferWords, InputWords {
  title: string
  pageTitle: string
  loading: string
  needsJs: string
  empty: string
  backToShop: string
  remove: string
  removeLabel: string
  increaseLabel: string
  decreaseLabel: string
  quantityLabel: string
  unitPrice: string
  unavailable: string
  /** daily_limit_reached: the menu's portions for the day ran out, or the day is closed. */
  soldOutToday: string
  dayClosed: string
  unavailableName: string
  onlyLeft: string
  /** The store's most of one product or option in an order (reply §1.6). */
  storeLimit: string
  quantityReduced: string
  removeUnavailableHint: string
  removeUnavailable: string
  couponLabel: string
  couponApply: string
  couponRemove: string
  couponApplied: string
  subtotal: string
  discount: string
  shipping: string
  shippingLater: string
  total: string
  freeShippingLeft: string
  minOrderLeft: string
  checkout: string
  windingDown: string
  failed: string
  retry: string
  cantSave: string
  totalUpdated: string
  summary: string
}

const ar: CartCopy = {
  ...OFFER_WORDS.ar,
  ...INPUT_WORDS.ar,
  title: 'سلة التسوق',
  pageTitle: 'سلة التسوق | {store}',
  loading: 'بنجهّز سلتك…',
  needsJs: 'السلة محتاجة JavaScript يكون شغال في المتصفح.',
  empty: 'سلتك فاضية لسه.',
  backToShop: 'كمّل تسوق',
  remove: 'شيل',
  removeLabel: 'شيل {name} من السلة',
  increaseLabel: 'زوّد كمية {name}',
  decreaseLabel: 'قلّل كمية {name}',
  quantityLabel: 'كمية {name}',
  unitPrice: 'سعر القطعة',
  unavailable: 'مش متاح دلوقتي',
  soldOutToday: 'الكمية بتاعة اليوم ده خلصت',
  dayClosed: 'الصنف ده مش متاح في اليوم ده',
  unavailableName: 'منتج مش متاح',
  onlyLeft: 'متاح {n} بس',
  storeLimit: 'المتجر بيبيع لحد {n} من ده في الطلب الواحد',
  quantityReduced: 'الكمية نزلت لـ {n}',
  removeUnavailableHint: 'شيل المنتجات اللي مش متاحة عشان تكمّل.',
  removeUnavailable: 'شيلهم',
  couponLabel: 'كود الخصم',
  couponApply: 'طبّق',
  couponRemove: 'شيل الكود',
  couponApplied: 'الكود اتطبّق',
  subtotal: 'المجموع',
  discount: 'الخصم',
  shipping: 'الشحن',
  shippingLater: 'بيتحسب في الخطوة الجاية',
  total: 'الإجمالي',
  freeShippingLeft: 'فاضل {amount} على الشحن المجاني',
  minOrderLeft: 'فاضل {amount} للحد الأدنى للطلب',
  checkout: 'إتمام الطلب',
  windingDown: 'المتجر مش بياخد طلبات دلوقتي.',
  failed: 'معرفناش نحسب السلة دلوقتي.',
  retry: 'جرّب تاني',
  cantSave: 'المتصفح ما حفظش التعديل. جرّب تاني.',
  totalUpdated: 'الإجمالي اتحدّث',
  summary: 'ملخص الطلب',
}

const en: CartCopy = {
  ...OFFER_WORDS.en,
  ...INPUT_WORDS.en,
  title: 'Your cart',
  pageTitle: 'Cart | {store}',
  loading: 'Getting your cart ready…',
  needsJs: 'The cart needs JavaScript turned on in your browser.',
  empty: 'Your cart is empty.',
  backToShop: 'Continue shopping',
  remove: 'Remove',
  removeLabel: 'Remove {name} from the cart',
  increaseLabel: 'Increase quantity of {name}',
  decreaseLabel: 'Decrease quantity of {name}',
  quantityLabel: 'Quantity of {name}',
  unitPrice: 'Unit price',
  unavailable: 'Not available',
  soldOutToday: "Sold out for the day",
  dayClosed: "Not available on that day",
  unavailableName: 'Product not available',
  onlyLeft: 'Only {n} available',
  storeLimit: 'The store sells up to {n} of this per order',
  quantityReduced: 'Quantity reduced to {n}',
  removeUnavailableHint: 'Remove the unavailable items to continue.',
  removeUnavailable: 'Remove them',
  couponLabel: 'Coupon code',
  couponApply: 'Apply',
  couponRemove: 'Remove code',
  couponApplied: 'Coupon applied',
  subtotal: 'Subtotal',
  discount: 'Discount',
  shipping: 'Shipping',
  shippingLater: 'Calculated at checkout',
  total: 'Total',
  freeShippingLeft: '{amount} left for free shipping',
  minOrderLeft: '{amount} left to reach the minimum order',
  checkout: 'Checkout',
  windingDown: "The store isn't taking orders right now.",
  failed: "We couldn't price your cart right now.",
  retry: 'Try again',
  cantSave: "Your browser didn't save that change. Try again.",
  totalUpdated: 'Total updated',
  summary: 'Order summary',
}

/** A restaurant delivers, it does not ship (spec 2026-12-22): the pages pass { delivery: isRestaurant(store) }. */
export const cartCopy = (locale: Locale, opts: { delivery?: boolean } = {}): CartCopy => {
  const base = locale === 'ar' ? ar : en
  if (!opts.delivery) return base
  return locale === 'ar'
    ? { ...base, shipping: 'التوصيل', freeShippingLeft: 'فاضل {amount} على التوصيل المجاني' }
    : { ...base, shipping: 'Delivery', freeShippingLeft: '{amount} left for free delivery' }
}
