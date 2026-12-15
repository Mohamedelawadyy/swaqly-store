import type { Locale } from '@/core/shared/i18n'
import type { FallbackLabels } from './form-model'

/** The checkout page's words. Templates: {amount} money, {min}/{max} numbers, {until} a date, {store} the store. */
export interface CheckoutCopy {
  title: string
  pageTitle: string
  loading: string
  needsJs: string
  stepsLabel: string
  stepCart: string
  stepDetails: string
  stepConfirm: string
  contact: string
  address: string
  extra: string
  extraNote: string
  payment: string
  optional: string
  required: string
  choose: string
  cod: string
  codHint: string
  consent: string
  summary: string
  items: string
  quantity: string
  subtotal: string
  discount: string
  shipping: string
  shippingFree: string
  chooseRegion: string
  total: string
  due: string
  eta: string
  etaMinutes: string
  couponLabel: string
  couponApply: string
  couponRemove: string
  couponApplied: string
  placeOrder: string
  codNotAllowed: string
  minOrderLeft: string
  unavailableInCart: string
  backToCart: string
  empty: string
  backToShop: string
  closed: string
  holiday: string
  holidayNoDate: string
  windingDown: string
  failed: string
  retry: string
  totalUpdated: string
  fallback: FallbackLabels
}

const ar: CheckoutCopy = {
  title: 'إتمام الطلب',
  pageTitle: 'إتمام الطلب | {store}',
  loading: 'بنجهّز طلبك…',
  needsJs: 'الصفحة دي محتاجة JavaScript يكون شغال في المتصفح.',
  stepsLabel: 'خطوات الطلب',
  stepCart: 'السلة',
  stepDetails: 'البيانات',
  stepConfirm: 'التأكيد',
  contact: 'بيانات التواصل',
  address: 'عنوان التوصيل',
  extra: 'تفاصيل إضافية',
  extraNote: 'من إعدادات المتجر',
  payment: 'طريقة الدفع',
  optional: 'اختياري',
  required: 'إجباري',
  choose: 'اختار…',
  cod: 'الدفع عند الاستلام',
  codHint: 'ادفع نقدًا للمندوب بعد فحص طلبك.',
  consent: 'ابعتولي العروض والجديد (تقدر تلغي في أي وقت)',
  summary: 'ملخص الطلب',
  items: 'طلبك',
  quantity: 'الكمية',
  subtotal: 'المجموع',
  discount: 'الخصم',
  shipping: 'الشحن',
  shippingFree: 'مجاني',
  chooseRegion: 'اختار محافظتك عشان تشوف الشحن',
  total: 'الإجمالي',
  due: 'المطلوب عند الاستلام',
  eta: 'التوصيل خلال {min}–{max} أيام',
  etaMinutes: 'التوصيل خلال {min}–{max} دقيقة',
  couponLabel: 'كود الخصم',
  couponApply: 'طبّق',
  couponRemove: 'شيل الكود',
  couponApplied: 'الكود اتطبّق',
  placeOrder: 'تأكيد الطلب',
  codNotAllowed: 'الدفع عند الاستلام مش متاح للمحافظة دي',
  minOrderLeft: 'فاضل {amount} للحد الأدنى للطلب',
  unavailableInCart: 'في منتجات مش متاحة في سلتك.',
  backToCart: 'ارجع للسلة',
  empty: 'سلتك فاضية',
  backToShop: 'كمّل تسوق',
  closed: 'المتجر مش بياخد طلبات دلوقتي.',
  holiday: 'المتجر في إجازة لحد {until}.',
  holidayNoDate: 'المتجر في إجازة دلوقتي.',
  windingDown: 'المتجر مش بياخد طلبات جديدة دلوقتي.',
  failed: 'معرفناش نحسب طلبك دلوقتي.',
  retry: 'جرّب تاني',
  totalUpdated: 'الإجمالي اتحدّث',
  fallback: {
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
  },
}

const en: CheckoutCopy = {
  title: 'Checkout',
  pageTitle: 'Checkout | {store}',
  loading: 'Getting your order ready…',
  needsJs: 'This page needs JavaScript turned on in your browser.',
  stepsLabel: 'Order steps',
  stepCart: 'Cart',
  stepDetails: 'Details',
  stepConfirm: 'Confirm',
  contact: 'Contact details',
  address: 'Delivery address',
  extra: 'A few more details',
  extraNote: 'Set by the store',
  payment: 'Payment',
  optional: 'optional',
  required: 'required',
  choose: 'Choose…',
  cod: 'Cash on delivery',
  codHint: 'Pay the courier in cash after checking your order.',
  consent: 'Send me offers and new arrivals (you can stop any time)',
  summary: 'Order summary',
  items: 'Your order',
  quantity: 'Quantity',
  subtotal: 'Subtotal',
  discount: 'Discount',
  shipping: 'Shipping',
  shippingFree: 'Free',
  chooseRegion: 'Choose your governorate to see shipping',
  total: 'Total',
  due: 'Due on delivery',
  eta: 'Delivered in {min}–{max} days',
  etaMinutes: 'Delivered in {min}–{max} minutes',
  couponLabel: 'Coupon code',
  couponApply: 'Apply',
  couponRemove: 'Remove code',
  couponApplied: 'Coupon applied',
  placeOrder: 'Place order',
  codNotAllowed: "Cash on delivery isn't available in this governorate",
  minOrderLeft: '{amount} left to reach the minimum order',
  unavailableInCart: 'Some items in your cart are not available.',
  backToCart: 'Back to cart',
  empty: 'Your cart is empty',
  backToShop: 'Continue shopping',
  closed: "The store isn't taking orders right now.",
  holiday: 'The store is on holiday until {until}.',
  holidayNoDate: 'The store is on holiday right now.',
  windingDown: "The store isn't taking new orders right now.",
  failed: "We couldn't price your order right now.",
  retry: 'Try again',
  totalUpdated: 'Total updated',
  fallback: {
    name: 'Full name',
    phone: 'Mobile number',
    email: 'Email',
    customer_notes: 'Order notes',
    region: 'Governorate',
    'address.city': 'City',
    'address.area': 'Area',
    'address.street': 'Street',
    'address.building': 'Building, floor, flat',
    'address.notes': 'Directions for the courier',
  },
}

export const checkoutCopy = (locale: Locale): CheckoutCopy => (locale === 'ar' ? ar : en)
