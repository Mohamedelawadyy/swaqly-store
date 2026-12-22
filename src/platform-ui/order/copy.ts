import type { OrderStatus } from '@/core/contract/curated'
import type { Locale } from '@/core/shared/i18n'
import type { StepKey } from './order-steps'

/** The order page's words. Templates: {name} the customer, {number} the order, {n} a count, {store} the store. */
export interface OrderCopy {
  pageTitle: string
  needsJs: string
  thanks: string
  thanksNote: string
  orderTitle: string
  placedOn: string
  linkTitle: string
  linkHint: string
  copyLink: string
  copied: string
  copyFailed: string
  stepsLabel: string
  steps: Record<StepKey, string>
  status: Record<OrderStatus, string>
  statusLabel: string
  askConfirm: string
  confirmOrder: string
  declineOrder: string
  areYouSure: string
  yesDecline: string
  no: string
  answerConfirmed: string
  answerDeclined: string
  lateAnswer: string
  answerFailed: string
  items: string
  returned: string
  amounts: string
  subtotal: string
  discount: string
  discountWithCode: string
  shipping: string
  shippingFree: string
  total: string
  prepaid: string
  credit: string
  collected: string
  due: string
  paidInFull: string
  points: string
  delivery: string
  payment: string
  cod: string
  paymentStatus: Record<'unpaid' | 'paid' | 'refunded', string>
  address: string
  notes: string
  notFound: string
  failed: string
  retry: string
  backHome: string
  keepShopping: string
  /** «قيّم مشترياتك» (spec 2026-12-17 product reviews §5). {n}: points. */
  rateTitle: string
  earnPoints: string
  allReviewedThanks: string
  signInToRate: string
  /** Signed in, on an order this account cannot show: rate from the account instead. */
  rateInAccount: string
  backToRows: string
  whatsapp: string
  loading: string
}

const ar: OrderCopy = {
  pageTitle: 'طلبك | {store}',
  needsJs: 'الصفحة دي محتاجة JavaScript يكون شغال في المتصفح.',
  thanks: 'شكرًا {name}، وصلنا طلبك!',
  thanksNote: 'المتجر هيتواصل معاك يأكد الطلب قريب.',
  orderTitle: 'طلب رقم #{number}',
  placedOn: 'اتطلب في',
  linkTitle: 'رابط متابعة الطلب',
  linkHint: 'احفظ الرابط عشان تتابع طلبك.',
  copyLink: 'انسخ',
  copied: 'اتنسخ',
  copyFailed: 'معرفناش ننسخ، انسخه بإيدك',
  stepsLabel: 'مراحل الطلب',
  steps: { pending: 'استلمنا', confirmed: 'اتأكد', processing: 'بيتجهز', shipped: 'اتشحن', delivered: 'اتسلّم' },
  status: {
    pending: 'مستني التأكيد',
    confirmed: 'اتأكد',
    processing: 'بيتجهز',
    shipped: 'اتشحن',
    delivered: 'اتسلّم',
    cancelled: 'ملغي',
    returned: 'مرتجع',
  },
  statusLabel: 'حالة الطلب',
  askConfirm: 'المتجر محتاج تأكيدك',
  confirmOrder: 'أكّد الطلب',
  declineOrder: 'ألغِ الطلب',
  areYouSure: 'متأكد؟ الطلب هيتلغي.',
  yesDecline: 'أيوه، ألغِ الطلب',
  no: 'لأ',
  answerConfirmed: 'تمام، الطلب اتأكد',
  answerDeclined: 'الطلب اتلغى',
  lateAnswer: 'الطلب اتغيّر قبل ردك',
  answerFailed: 'معرفناش نبعت ردك، جرّب تاني',
  items: 'المنتجات',
  returned: 'اترجع {n}',
  amounts: 'المبالغ',
  subtotal: 'المجموع',
  discount: 'الخصم',
  discountWithCode: 'الخصم ({code})',
  shipping: 'الشحن',
  shippingFree: 'مجاني',
  total: 'الإجمالي',
  prepaid: 'مدفوع مقدمًا',
  credit: 'من رصيدك',
  collected: 'اتدفع',
  due: 'المطلوب عند الاستلام',
  paidInFull: 'مدفوع بالكامل',
  points: '+{n} نقطة بعد الاستلام',
  delivery: 'التوصيل والدفع',
  payment: 'الدفع',
  cod: 'الدفع عند الاستلام',
  paymentStatus: { unpaid: 'لسه ما اتدفعش', paid: 'اتدفع', refunded: 'اترجّع المبلغ' },
  address: 'العنوان',
  notes: 'ملاحظاتك',
  notFound: 'مش لاقيين الطلب ده. اتأكد من الرابط',
  failed: 'معرفناش نجيب الطلب دلوقتي.',
  retry: 'جرّب تاني',
  backHome: 'الرئيسية',
  keepShopping: 'كمّل تسوق',
  rateTitle: 'قيّم مشترياتك',
  earnPoints: 'اكسب {n} نقطة لكل تقييم يُنشر',
  allReviewedThanks: 'شكرًا، قيّمت كل مشترياتك',
  signInToRate: 'ادخل حسابك عشان تقيّم مشترياتك',
  rateInAccount: 'قيّم مشترياتك من حسابك',
  backToRows: 'إلغاء',
  whatsapp: 'كلّم المتجر على واتساب',
  loading: 'بنجيب طلبك…',
}

const en: OrderCopy = {
  pageTitle: 'Your order | {store}',
  needsJs: 'This page needs JavaScript turned on in your browser.',
  thanks: 'Thank you {name}, we got your order!',
  thanksNote: 'The store will contact you soon to confirm it.',
  orderTitle: 'Order #{number}',
  placedOn: 'Placed on',
  linkTitle: 'Order tracking link',
  linkHint: 'Save the link to follow your order.',
  copyLink: 'Copy',
  copied: 'Copied',
  copyFailed: "Couldn't copy. Copy it by hand.",
  stepsLabel: 'Order progress',
  steps: {
    pending: 'Received',
    confirmed: 'Confirmed',
    processing: 'Being prepared',
    shipped: 'Shipped',
    delivered: 'Delivered',
  },
  status: {
    pending: 'Awaiting confirmation',
    confirmed: 'Confirmed',
    processing: 'Being prepared',
    shipped: 'Shipped',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
    returned: 'Returned',
  },
  statusLabel: 'Order status',
  askConfirm: 'The store needs your confirmation',
  confirmOrder: 'Confirm order',
  declineOrder: 'Cancel order',
  areYouSure: 'Are you sure? The order will be cancelled.',
  yesDecline: 'Yes, cancel it',
  no: 'No',
  answerConfirmed: 'Done, the order is confirmed',
  answerDeclined: 'The order is cancelled',
  lateAnswer: 'The order changed before your answer',
  answerFailed: "We couldn't send your answer. Try again.",
  items: 'Items',
  returned: '{n} returned',
  amounts: 'Amounts',
  subtotal: 'Subtotal',
  discount: 'Discount',
  discountWithCode: 'Discount ({code})',
  shipping: 'Shipping',
  shippingFree: 'Free',
  total: 'Total',
  prepaid: 'Paid in advance',
  credit: 'From your credit',
  collected: 'Paid',
  due: 'Due on delivery',
  paidInFull: 'Paid in full',
  points: '+{n} points after delivery',
  delivery: 'Delivery and payment',
  payment: 'Payment',
  cod: 'Cash on delivery',
  paymentStatus: { unpaid: 'Not paid yet', paid: 'Paid', refunded: 'Refunded' },
  address: 'Address',
  notes: 'Your notes',
  notFound: "We can't find this order. Check the link.",
  failed: "We couldn't load the order right now.",
  retry: 'Try again',
  backHome: 'Home',
  keepShopping: 'Continue shopping',
  rateTitle: 'Review your purchases',
  earnPoints: 'Earn {n} points per published review',
  allReviewedThanks: "Thanks, you've reviewed all your purchases",
  signInToRate: 'Sign in to review your purchases',
  rateInAccount: 'Review your purchases in your account',
  backToRows: 'Cancel',
  whatsapp: 'Message the store on WhatsApp',
  loading: 'Loading your order…',
}

/**
 * A restaurant delivers, it does not ship (spec 2026-12-22): the pages pass { delivery: isRestaurant(store) }.
 * A services store's order is a booking request the store confirms by phone: { booking: isServices(store) }.
 */
export const orderCopy = (locale: Locale, opts: { delivery?: boolean; booking?: boolean } = {}): OrderCopy => {
  let copy = locale === 'ar' ? ar : en
  if (opts.delivery) {
    const out = locale === 'ar' ? 'خرج للتوصيل' : 'Out for delivery'
    copy = {
      ...copy,
      shipping: locale === 'ar' ? 'التوصيل' : 'Delivery',
      steps: { ...copy.steps, shipped: out },
      status: { ...copy.status, shipped: out },
    }
  }
  if (opts.booking)
    copy = {
      ...copy,
      thanksNote:
        locale === 'ar'
          ? 'طلب الحجز وصل، المتجر هيكلمك يأكد الميعاد'
          : 'Your booking request is in. The store will call you to confirm the time.',
    }
  return copy
}
