import type { Locale } from '@/core/shared/i18n'
import type { FallbackLabels } from './form-model'
import type { MessageId } from './submit'
import { INPUT_WORDS, type InputWords } from '../line-inputs'
import { OFFER_WORDS, type OfferWords } from '../offers'

/** The checkout page's words. Templates: {amount} money, {min}/{max} numbers, {until} a date, {store} the store. */
export interface CheckoutCopy extends OfferWords, InputWords {
  title: string
  /** Booking (a services store): the appointment section, its two groups, the error without a time, and no service. */
  appointment: string
  pickDay: string
  pickHour: string
  chooseSlot: string
  /** A service's people or places, where the shopper may choose; the time just taken; the terms before paying. */
  pickResource: string
  anyResource: string
  startTaken: string
  freeCancelUntil: string
  freeCancelPassed: string
  depositAsked: string
  depositDepends: string
  maxKeep: string
  /** A menu store's delivery slot (store.slots required). */
  deliveryTime: string
  pickDate: string
  pickSlot: string
  slotStates: { full: string; too_soon: string; closed: string }
  slotsLoading: string
  slotsFailed: string
  slotsNone: string
  chooseDeliveryTime: string
  slotGone: string
  /** Shipping methods of the shopper's zone (backend reply 2026-12-25 §5.1). */
  deliveryMethod: string
  chooseMethod: string
  methodGone: string
  methodFree: string
  methodFreeOver: string
  methodDays: string
  methodMinutes: string
  pickupAt: string
  methodNoCod: string
  codNotForMethod: string
  /** A rental's stretch on /book (business-types §74.2). */
  rentalTitle: string
  rentalFrom: string
  rentalTo: string
  rentalNights: string
  rentalDays: string
  rentalDeposit: string
  rentalId: string
  rentalChange: string
  noService: string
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
  regionsFailed: string
  /** {name} and {phone}: the signed-in shopper the order is placed for. */
  signedInAs: string
  notYou: string
  savedAddresses: string
  newAddress: string
  sessionEnded: string
  signIn: string
  /** {code}: the friend's invite code (spec 2026-12-17 §7). */
  friendApplied: string
  friendRemove: string
  couponOverFriend: string
  friendRefused: string
  /** {amount}: the shopper's store credit (spec 2026-12-17 §8). */
  useCredit: string
  fromCredit: string
  paidByCredit: string
  regionsRetry: string
  fallback: FallbackLabels
  placing: string
  requiredField: string
  repriced: string
  /** 409 offers_changed: an offer ended or a price changed between the quote and the order. */
  offersChanged: string
  whatsapp: string
  messages: Record<MessageId, string>
  otpTitle: string
  otpSent: string
  otpLabel: string
  otpSubmit: string
  otpChecking: string
  otpResend: string
  otpResendIn: string
  otpChangePhone: string
  otpInvalid: string
  otpExpired: string
  otpNew: string
  otpLimit: string
  otpCantSend: string
  otpBadCode: string
  close: string
}

const ar: CheckoutCopy = {
  ...OFFER_WORDS.ar,
  ...INPUT_WORDS.ar,
  title: 'إتمام الطلب',
  appointment: 'الميعاد',
  pickDay: 'اختار اليوم',
  pickHour: 'اختار الساعة',
  chooseSlot: 'اختار اليوم والساعة',
  pickResource: 'مع مين؟',
  anyResource: 'أي حد فاضي',
  startTaken: 'الميعاد ده اتحجز دلوقتي. اختار ميعاد تاني.',
  freeCancelUntil: 'تقدر تلغي ببلاش لحد {date}.',
  freeCancelPassed: 'الميعاد قريب: لو لغيت مش هيبقى ببلاش.',
  depositAsked: 'عربون {amount} بيتدفع مع الحجز.',
  depositDepends: 'ممكن يتطلب عربون لحد {amount} مع الحجز.',
  maxKeep: 'لو لغيت متأخر أو مجيتش، المتجر ممكن يحتفظ بـ {percent}٪.',
  deliveryTime: 'ميعاد التوصيل',
  pickDate: 'اليوم',
  pickSlot: 'الميعاد',
  slotStates: { full: 'محجوز', too_soon: 'قريب أوي', closed: 'مقفول' },
  slotsLoading: 'بنجيب المواعيد…',
  slotsFailed: 'معرفناش نجيب مواعيد اليوم ده.',
  slotsNone: 'مفيش مواعيد فاضية في اليوم ده، اختار يوم تاني.',
  chooseDeliveryTime: 'اختار ميعاد التوصيل',
  slotGone: 'الميعاد ده مبقاش متاح، اختار ميعاد تاني.',
  deliveryMethod: 'طريقة التوصيل',
  chooseMethod: 'اختار طريقة التوصيل',
  methodGone: 'طريقة التوصيل دي مبقتش متاحة، اختار طريقة تانية.',
  methodFree: 'مجاني',
  methodFreeOver: 'مجاني للطلبات من {amount}',
  methodDays: 'خلال {min}–{max} أيام',
  methodMinutes: 'خلال {min}–{max} دقيقة',
  pickupAt: 'هتستلم من: {place}',
  methodNoCod: 'من غير دفع عند الاستلام',
  codNotForMethod: 'الدفع عند الاستلام مش متاح مع طريقة التوصيل دي، اختار طريقة تانية.',
  rentalTitle: 'أيام الإيجار',
  rentalFrom: 'الاستلام',
  rentalTo: 'الرجوع',
  rentalNights: '{n} ليلة',
  rentalDays: '{n} يوم',
  rentalDeposit: 'تأمين {amount} بيتدفع وقت الاستلام، برّه الطلب، وبيرجعلك بعد التسليم.',
  rentalId: 'هات بطاقتك معاك وقت الاستلام: بنشوفها بس، مش بناخد صورة منها.',
  rentalChange: 'غيّر الأيام',
  noService: 'اختار خدمة الأول',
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
  regionsFailed: 'معرفناش نجيب قايمة المحافظات.',
  signedInAs: 'بتطلب باسم {name} · {phone}',
  notYou: 'مش إنت؟',
  savedAddresses: 'العناوين المحفوظة',
  newAddress: 'عنوان جديد',
  sessionEnded: 'جلستك انتهت. ادخل تاني أو كمّل كضيف.',
  signIn: 'ادخل',
  friendApplied: 'خصم دعوة صاحبك ({code})',
  friendRemove: 'شيله',
  couponOverFriend: 'كوبون الخصم مكان خصم صاحبك.',
  friendRefused: 'الطلب متبعتش: كود صاحبك مش شغّال، والحساب اتغيّر. راجعه وأكّد.',
  useCredit: 'استخدم رصيدي ({amount})',
  fromCredit: 'من رصيدك',
  paidByCredit: 'الطلب مدفوع بالكامل من رصيدك.',
  regionsRetry: 'حمّل المحافظات تاني',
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
  placing: 'جاري التأكيد...',
  requiredField: 'الخانة دي مطلوبة',
  repriced: 'اتغيّر حاجة في سلتك، راجع الملخص',
  offersChanged: 'الطلب متبعتش: عرض خلص أو سعر اتغيّر، والحساب اتعمل من جديد. راجعه وأكّد.',
  whatsapp: 'كلّم المتجر على واتساب',
  messages: {
    closedLimit: 'المتجر مش بياخد طلبات دلوقتي، جرّب تاني بعدين',
    holiday: 'المتجر في إجازة دلوقتي',
    windingDown: 'المتجر مش بياخد طلبات جديدة دلوقتي',
    notAccepted: 'تعذّر إتمام الطلب، تواصل مع المتجر',
    tooMany: 'طلبات كتير، جرّب بعد شوية',
    network: 'النت قطع. اضغط تأكيد تاني، مش هيتكرر',
    generic: 'حصلت مشكلة ومعرفناش نأكد الطلب. جرّب تاني',
    regionInvalid: 'اختار محافظة من القايمة',
    regionNotServed: 'المتجر مش بيوصّل للمحافظة دي لسه',
    codNotInZone: 'الدفع عند الاستلام مش متاح للمحافظة دي',
    bookingTaken: 'الأيام دي اتحجزت دلوقتي. ارجع اختار أيام تانية.',
    rentalStretch: 'المدة دي مش مسموحة. ارجع اختار أيام تانية.',
    bookingLimit: 'عندك حجوزات مفتوحة كتير بنفس الرقم. تابعها من صفحة الطلبات.',
  },
  otpTitle: 'أكّد رقمك',
  otpSent: 'بعتنا كود لـ {phone}',
  otpLabel: 'الكود',
  otpSubmit: 'تأكيد وإرسال الطلب',
  otpChecking: 'بنتأكد...',
  otpResend: 'إعادة الإرسال',
  otpResendIn: 'إعادة الإرسال بعد {s} ثانية',
  otpChangePhone: 'تغيير الرقم',
  otpInvalid: 'الكود غلط، فاضل {n} محاولات',
  otpExpired: 'الكود انتهى',
  otpNew: 'ابعت كود جديد',
  otpLimit: 'طلبت أكواد كتير، جرّب بعد ساعة',
  otpCantSend: 'مش قادرين نبعت الكود دلوقتي، جرّب بعدين',
  otpBadCode: 'اكتب الكود، من 4 لـ 8 أرقام',
  close: 'اقفل',
}

const en: CheckoutCopy = {
  ...OFFER_WORDS.en,
  ...INPUT_WORDS.en,
  title: 'Checkout',
  appointment: 'Appointment',
  pickDay: 'Day',
  pickHour: 'Time',
  chooseSlot: 'Choose a day and time',
  pickResource: 'With whom?',
  anyResource: 'Anyone free',
  startTaken: 'That time was just booked. Choose another.',
  freeCancelUntil: 'Free cancellation until {date}.',
  freeCancelPassed: 'This time is close: cancelling won’t be free.',
  depositAsked: 'A deposit of {amount} is paid with the booking.',
  depositDepends: 'A deposit of up to {amount} may be asked with the booking.',
  maxKeep: 'If you cancel late or don’t come, the store may keep {percent}%.',
  deliveryTime: 'Delivery time',
  pickDate: 'Day',
  pickSlot: 'Time',
  slotStates: { full: 'Full', too_soon: 'Too soon', closed: 'Closed' },
  slotsLoading: 'Getting the times…',
  slotsFailed: "We couldn't get that day's times.",
  slotsNone: 'No free times that day. Choose another day.',
  chooseDeliveryTime: 'Choose a delivery time',
  slotGone: "That time isn't available anymore. Choose another.",
  deliveryMethod: 'Delivery method',
  chooseMethod: 'Choose a delivery method',
  methodGone: "That delivery method isn't available anymore. Choose another.",
  methodFree: 'Free',
  methodFreeOver: 'Free on orders of {amount} or more',
  methodDays: 'In {min}–{max} days',
  methodMinutes: 'In {min}–{max} minutes',
  pickupAt: 'Collect from: {place}',
  methodNoCod: 'No cash on delivery',
  codNotForMethod: "Cash on delivery isn't available with this delivery method. Choose another.",
  rentalTitle: 'Rental dates',
  rentalFrom: 'Pickup',
  rentalTo: 'Return',
  rentalNights: '{n} nights',
  rentalDays: '{n} days',
  rentalDeposit: 'A {amount} security deposit is paid at pickup, outside the order, and given back after the return.',
  rentalId: 'Bring your ID to the pickup: it is only looked at, never copied.',
  rentalChange: 'Change the dates',
  noService: 'Choose a service first',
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
  regionsFailed: "We couldn't load the list of governorates.",
  signedInAs: 'Ordering as {name} · {phone}',
  notYou: 'Not you?',
  savedAddresses: 'Saved addresses',
  newAddress: 'A new address',
  sessionEnded: 'Your session ended. Sign in again or continue as a guest.',
  signIn: 'Sign in',
  friendApplied: "Your friend's discount ({code})",
  friendRemove: 'Remove',
  couponOverFriend: "The coupon replaces your friend's discount.",
  friendRefused: "Your order wasn't placed: your friend's code no longer works and the total changed. Check it and confirm.",
  useCredit: 'Use my credit ({amount})',
  fromCredit: 'From your credit',
  paidByCredit: 'Your credit pays the whole order.',
  regionsRetry: 'Load them again',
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
  placing: 'Placing your order...',
  requiredField: 'This field is required',
  repriced: 'Something in your cart changed. Check the summary.',
  offersChanged: "Your order wasn't placed: an offer ended or a price changed, so the total was worked out again. Check it and confirm.",
  whatsapp: 'Message the store on WhatsApp',
  messages: {
    closedLimit: "The store isn't taking orders right now. Try again later.",
    holiday: 'The store is on holiday right now.',
    windingDown: "The store isn't taking new orders right now.",
    notAccepted: "We couldn't place this order. Please contact the store.",
    tooMany: 'Too many attempts. Try again in a little while.',
    network: "The connection dropped. Press place order again: it won't be placed twice.",
    generic: "Something went wrong and the order wasn't placed. Try again.",
    regionInvalid: 'Choose a governorate from the list.',
    regionNotServed: "The store doesn't deliver to this governorate yet.",
    codNotInZone: "Cash on delivery isn't available in this governorate.",
    bookingTaken: 'Those dates were just booked. Go back and choose others.',
    rentalStretch: "That stretch isn't allowed. Go back and choose other dates.",
    bookingLimit: 'You have too many open bookings with this number. Follow them from the orders page.',
  },
  otpTitle: 'Confirm your number',
  otpSent: 'We sent a code to {phone}',
  otpLabel: 'Code',
  otpSubmit: 'Confirm and place order',
  otpChecking: 'Checking...',
  otpResend: 'Resend code',
  otpResendIn: 'Resend in {s} s',
  otpChangePhone: 'Change number',
  otpInvalid: 'Wrong code, {n} tries left',
  otpExpired: 'The code expired',
  otpNew: 'Send a new code',
  otpLimit: 'Too many codes requested. Try again in an hour.',
  otpCantSend: "We can't send the code right now. Try later.",
  otpBadCode: 'Type the code: 4 to 8 digits',
  close: 'Close',
}

/**
 * A restaurant delivers, it does not ship (spec 2026-12-22): the pages pass { delivery: isRestaurant(store) }.
 * A services store books a time instead (spec 2026-12-22 services booking): /book passes { booking: true }.
 */
export const checkoutCopy = (locale: Locale, opts: { delivery?: boolean; booking?: boolean; rental?: boolean } = {}): CheckoutCopy => {
  let copy = locale === 'ar' ? ar : en
  if (opts.delivery)
    copy =
      locale === 'ar'
        ? { ...copy, shipping: 'التوصيل', chooseRegion: 'اختار محافظتك عشان تشوف رسوم التوصيل' }
        : { ...copy, shipping: 'Delivery', chooseRegion: 'Choose your governorate to see the delivery fee' }
  if (opts.booking)
    copy =
      locale === 'ar'
        ? { ...copy, title: 'احجز ميعاد', pageTitle: 'احجز ميعاد | {store}', placeOrder: 'احجز الميعاد', backToCart: 'ارجع للخدمة' }
        : { ...copy, title: 'Book a time', pageTitle: 'Book a time | {store}', placeOrder: 'Book', backToCart: 'Back to the service' }
  if (opts.rental)
    copy =
      locale === 'ar'
        ? { ...copy, title: 'احجز الإيجار', pageTitle: 'احجز الإيجار | {store}', placeOrder: 'احجز', backToCart: 'ارجع للمنتج' }
        : { ...copy, title: 'Book the rental', pageTitle: 'Book the rental | {store}', placeOrder: 'Book', backToCart: 'Back to the product' }
  return copy
}
