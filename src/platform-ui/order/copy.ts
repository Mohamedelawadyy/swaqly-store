import type { BookingStatus, ExchangeRequestReason, ExchangeRequestStatus, OrderStatus, RentalKeptReason, RentalReturnState } from '@/core/contract/curated'
import type { Locale } from '@/core/shared/i18n'
import { INPUT_WORDS, type InputWords } from '../line-inputs'
import type { StepKey } from './order-steps'

/** The order page's words. Templates: {name} the customer, {number} the order, {n} a count, {store} the store. */
export interface OrderCopy extends InputWords {
  /** A menu store's delivery slot. */
  deliveryTime: string
  /** The order's shipping method (delivery, express) and, for a pickup, where to collect it. */
  deliveryMethod: string
  pickupFrom: string
  readyForPickup: string
  /** Exchange requests (backend reply 2026-12-25 §7.2). {date} a date, {amount} money, {wanted} the options, {n} pieces. */
  exchangeTitle: string
  exchangeOpenUntil: string
  exchangeAfterDelivery: string
  exchangeClosed: string
  exchangeStatus: Record<ExchangeRequestStatus, string>
  exchangeReason: Record<ExchangeRequestReason, string>
  exchangeWanted: string
  exchangeSame: string
  exchangeNoDifference: string
  exchangeCollect: string
  exchangeCollectAbout: string
  exchangeRefund: string
  exchangeRefundAbout: string
  exchangeShippingMayApply: string
  exchangeAnswerBy: string
  exchangeOrder: string
  exchangeWithdraw: string
  exchangeWithdrawSure: string
  exchangeWithdrawYes: string
  exchangeWithdrawn: string
  exchangeChanged: string
  exchangeFailed: string
  /** A rental (business-types §74.2). {amount} {refunded} {kept} money, {n} days or nights. */
  rentalTitle: string
  rentalPickup: string
  rentalPickedUp: string
  rentalReturn: string
  rentalHandedBack: string
  rentalLength: string
  rentalNights: string
  rentalDays: string
  rentalUnit: string
  rentalDetail: Record<string, string>
  rentalReturnState: Record<Exclude<RentalReturnState, 'not_applicable' | 'not_due'>, string>
  rentalDeposit: string
  rentalDepositDue: string
  rentalDepositCollected: string
  rentalDepositWaived: string
  rentalDepositNotCollected: string
  rentalDepositRefunded: string
  rentalDepositPartlyKept: string
  rentalDepositKept: string
  rentalKeptReason: Record<RentalKeptReason, string>
  rentalIdCheck: string
  /** A service's booking (business-types §66.2): the facts, its status, and cancelling by link. */
  bookingTitle: string
  bookingWhen: string
  bookingWith: string
  bookingWhere: string
  bookingParty: string
  bookingPartyOf: string
  bookingStatus: Record<BookingStatus, string>
  bookingCancelUntil: string
  bookingCancel: string
  bookingCancelSure: string
  bookingCancelYes: string
  bookingCancelled: string
  bookingCancelClosed: string
  bookingCancelNotAllowed: string
  bookingCancelFailed: string
  bookingMove: string
  bookingMoveTitle: string
  bookingMoveSave: string
  bookingMoveKeep: string
  bookingMoved: string
  bookingMoveLimit: string
  bookingMoveNotAllowed: string
  bookingMoveFailed: string
  bookingTooMany: string
  /** Extending a rental (signed in, business-types §74 step 7). */
  rentalExtend: string
  rentalExtendTitle: string
  rentalExtendUntil: string
  rentalExtendPrice: string
  rentalExtendConfirm: string
  rentalExtendPlaced: string
  rentalExtendPriceChanged: string
  rentalExtendLater: string
  rentalExtendTaken: string
  rentalExtendFailed: string
  rentalExtendPending: string
  rentalExtendClosed: string
  rentalExtendNotAllowed: string
  rentalExtendReturnMoved: string
  rentalExtendSignIn: string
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
  ...INPUT_WORDS.ar,
  deliveryTime: 'ميعاد التوصيل',
  deliveryMethod: 'طريقة التوصيل',
  pickupFrom: 'هتستلم طلبك من',
  readyForPickup: 'طلبك جاهز، تقدر تيجي تستلمه.',
  exchangeTitle: 'الاستبدال',
  exchangeOpenUntil: 'تقدر تطلب استبدال لحد {date}.',
  exchangeAfterDelivery: 'تقدر تطلب استبدال بعد ما الطلب يوصلك.',
  exchangeClosed: 'الاستبدال مبقاش متاح للطلب ده.',
  exchangeStatus: {
    requested: 'مستني رد المتجر',
    accepted: 'اتقبل',
    declined: 'اترفض',
    withdrawn: 'اتسحب',
    completed: 'خلص',
    expired: 'خلص وقته من غير رد',
  },
  exchangeReason: {
    wrong_size: 'المقاس مش مظبوط',
    wrong_colour: 'اللون مش زي ما عايز',
    defective: 'فيه عيب',
    not_as_described: 'مش زي الوصف',
    changed_mind: 'غيّرت رأيي',
    other: 'سبب تاني',
  },
  exchangeWanted: '{n} قطعة بـ {wanted}',
  exchangeSame: '{n} قطعة بنفسها',
  exchangeNoDifference: 'من غير فرق في السعر',
  exchangeCollect: 'هتدفع الفرق: {amount}',
  exchangeCollectAbout: 'هتدفع فرق حوالي {amount}',
  exchangeRefund: 'هيرجعلك الفرق: {amount}',
  exchangeRefundAbout: 'هيرجعلك فرق حوالي {amount}',
  exchangeShippingMayApply: 'ده تقدير، وممكن يتضاف عليه شحن حسب سياسة المتجر.',
  exchangeAnswerBy: 'المتجر هيرد لحد {date}.',
  exchangeOrder: 'طلب الاستبدال #{number}',
  exchangeWithdraw: 'اسحب الطلب',
  exchangeWithdrawSure: 'متأكد إنك عايز تسحب طلب الاستبدال؟',
  exchangeWithdrawYes: 'أيوه، اسحبه',
  exchangeWithdrawn: 'سحبنا طلب الاستبدال.',
  exchangeChanged: 'المتجر رد على الطلب أو وقته خلص، دي حالته دلوقتي.',
  exchangeFailed: 'معرفناش نسحب الطلب، جرّب تاني.',
  rentalTitle: 'الإيجار',
  rentalPickup: 'الاستلام',
  rentalPickedUp: 'اتاستلم',
  rentalReturn: 'الرجوع',
  rentalHandedBack: 'اترجع',
  rentalLength: 'المدة',
  rentalNights: '{n} ليلة',
  rentalDays: '{n} يوم',
  rentalUnit: 'اللي هتستلمه',
  rentalDetail: { year: 'سنة الصنع', color: 'اللون', plate: 'رقم اللوحة', address: 'العنوان', area: 'المنطقة', bedrooms: 'غرف النوم' },
  rentalReturnState: { due: 'ميعاد الرجوع النهارده', overdue: 'عدّى ميعاد الرجوع', handed_back: 'اترجع' },
  rentalDeposit: 'التأمين',
  rentalDepositDue: '{amount} بيتدفع وقت الاستلام، برّه الطلب',
  rentalDepositCollected: 'اتدفع {amount}، وبيرجعلك بعد التسليم',
  rentalDepositWaived: 'المتجر اتنازل عنه',
  rentalDepositNotCollected: 'متدفعش',
  rentalDepositRefunded: 'رجعلك {amount} كامل',
  rentalDepositPartlyKept: 'رجعلك {refunded}، والمتجر خصم {kept}',
  rentalDepositKept: 'المتجر خصم التأمين كله ({kept})',
  rentalKeptReason: { damage: 'بسبب تلف.', late_return: 'بسبب التأخير في الرجوع.', fuel: 'بسبب البنزين.', cleaning: 'بسبب التنضيف.', other: '' },
  rentalIdCheck: 'هات بطاقتك معاك وقت الاستلام: بنشوفها بس، مش بناخد صورة منها.',
  bookingTitle: 'الحجز',
  bookingWhen: 'الميعاد',
  bookingWith: 'مع',
  bookingWhere: 'المكان',
  bookingParty: 'العدد',
  bookingPartyOf: '{n} أشخاص',
  bookingStatus: {
    held: 'مستني التأكيد',
    booked: 'محجوز',
    expired: 'خلص وقته',
    cancelled_by_customer: 'اتلغى منك',
    cancelled_by_store: 'المتجر لغاه',
    attended: 'اتعمل',
    no_show: 'محضرتش',
  },
  bookingCancelUntil: 'تقدر تلغي الحجز لحد {date}.',
  bookingCancel: 'الغي الحجز',
  bookingCancelSure: 'متأكد إنك عايز تلغي الحجز؟',
  bookingCancelYes: 'أيوه، الغيه',
  bookingCancelled: 'الحجز اتلغى.',
  bookingCancelClosed: 'وقت الإلغاء خلص. كلّم المتجر لو محتاج تغيّر.',
  bookingCancelNotAllowed: 'المتجر مش بيلغي الحجوزات من اللينك. كلّمه مباشرة.',
  bookingCancelFailed: 'معرفناش نلغي الحجز. جرّب تاني.',
  bookingMove: 'غيّر الميعاد',
  bookingMoveTitle: 'اختار ميعاد جديد',
  bookingMoveSave: 'احفظ الميعاد الجديد',
  bookingMoveKeep: 'سيبه زي ما هو',
  bookingMoved: 'الميعاد اتغيّر.',
  bookingMoveLimit: 'غيّرت الميعاد أكتر من المسموح. كلّم المتجر لو محتاج تغيّره تاني.',
  bookingMoveNotAllowed: 'المتجر مش بيغيّر المواعيد من اللينك. كلّمه مباشرة.',
  bookingMoveFailed: 'معرفناش نغيّر الميعاد. جرّب تاني.',
  bookingTooMany: 'طلبات كتير في وقت قصير. استنى شوية وجرّب تاني.',
  rentalExtend: 'مدّ الإيجار',
  rentalExtendTitle: 'لحد إمتى؟',
  rentalExtendUntil: 'هترجّعه يوم',
  rentalExtendPrice: 'الرجوع هيبقى {date}، والمدّ بـ {amount}.',
  rentalExtendConfirm: 'أكّد المدّ',
  rentalExtendPlaced: 'المدّ اتعمل في طلب جديد #{number}، المطلوب {amount}. افتحه عشان تدفع.',
  rentalExtendPriceChanged: 'السعر اتغيّر. راجعه وأكّد تاني.',
  rentalExtendLater: 'اختار يوم بعد ميعاد الرجوع الحالي.',
  rentalExtendTaken: 'الوحدة مش فاضية لحد اليوم ده. اختار يوم أقرب.',
  rentalExtendFailed: 'معرفناش نمدّ الإيجار. جرّب تاني.',
  rentalExtendPending: 'فيه مدّ قبل كده مستني الدفع. ادفعه الأول.',
  rentalExtendClosed: 'الإيجار ده مبقاش ينفع يتمدّ.',
  rentalExtendNotAllowed: 'المتجر مش بيمدّ الإيجار من هنا. كلّمه مباشرة.',
  rentalExtendReturnMoved: 'ميعاد الرجوع اتغيّر. راجعه وجرّب تاني.',
  rentalExtendSignIn: 'سجّل دخولك تاني عشان تمدّ الإيجار.',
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
  steps: {
    pending: 'استلمنا',
    confirmed: 'اتأكد',
    processing: 'بيتجهز',
    shipped: 'اتشحن',
    delivered: 'اتسلّم',
    ready_for_pickup: 'جاهز للاستلام',
    collected: 'اتاستلم',
  },
  status: {
    pending: 'مستني التأكيد',
    confirmed: 'اتأكد',
    processing: 'بيتجهز',
    shipped: 'اتشحن',
    delivered: 'اتسلّم',
    cancelled: 'ملغي',
    returned: 'مرتجع',
    ready_for_pickup: 'جاهز للاستلام',
    collected: 'اتاستلم',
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
  ...INPUT_WORDS.en,
  deliveryTime: 'Delivery time',
  deliveryMethod: 'Delivery method',
  pickupFrom: 'Collect your order from',
  readyForPickup: 'Your order is ready for pickup.',
  exchangeTitle: 'Exchange',
  exchangeOpenUntil: 'You can ask for an exchange until {date}.',
  exchangeAfterDelivery: 'You can ask for an exchange once the order reaches you.',
  exchangeClosed: 'This order can no longer be exchanged.',
  exchangeStatus: {
    requested: 'Waiting for the store',
    accepted: 'Accepted',
    declined: 'Declined',
    withdrawn: 'Withdrawn',
    completed: 'Completed',
    expired: 'Expired without an answer',
  },
  exchangeReason: {
    wrong_size: 'Wrong size',
    wrong_colour: 'Wrong colour',
    defective: 'Defective',
    not_as_described: 'Not as described',
    changed_mind: 'Changed my mind',
    other: 'Another reason',
  },
  exchangeWanted: '{n} × {wanted}',
  exchangeSame: '{n} × the same piece',
  exchangeNoDifference: 'No price difference',
  exchangeCollect: 'You pay the difference: {amount}',
  exchangeCollectAbout: 'You pay about {amount} more',
  exchangeRefund: 'You get back: {amount}',
  exchangeRefundAbout: 'You get about {amount} back',
  exchangeShippingMayApply: "This is an estimate; shipping may be added under the store's policy.",
  exchangeAnswerBy: 'The store answers by {date}.',
  exchangeOrder: 'Exchange order #{number}',
  exchangeWithdraw: 'Withdraw the request',
  exchangeWithdrawSure: 'Withdraw this exchange request?',
  exchangeWithdrawYes: 'Yes, withdraw it',
  exchangeWithdrawn: 'Your exchange request was withdrawn.',
  exchangeChanged: 'The store answered or the time ran out. This is where it stands now.',
  exchangeFailed: "Couldn't withdraw the request. Try again.",
  rentalTitle: 'Rental',
  rentalPickup: 'Pickup',
  rentalPickedUp: 'Picked up',
  rentalReturn: 'Return',
  rentalHandedBack: 'Returned',
  rentalLength: 'Length',
  rentalNights: '{n} nights',
  rentalDays: '{n} days',
  rentalUnit: 'What you get',
  rentalDetail: { year: 'Year', color: 'Colour', plate: 'Plate', address: 'Address', area: 'Area', bedrooms: 'Bedrooms' },
  rentalReturnState: { due: 'Due back today', overdue: 'Past its return time', handed_back: 'Returned' },
  rentalDeposit: 'Security deposit',
  rentalDepositDue: '{amount}, paid at pickup, outside the order',
  rentalDepositCollected: '{amount} paid, given back after the return',
  rentalDepositWaived: 'Waived by the store',
  rentalDepositNotCollected: 'Not paid',
  rentalDepositRefunded: '{amount} given back in full',
  rentalDepositPartlyKept: '{refunded} given back, {kept} kept by the store',
  rentalDepositKept: 'Kept in full by the store ({kept})',
  rentalKeptReason: { damage: 'For damage.', late_return: 'For the late return.', fuel: 'For fuel.', cleaning: 'For cleaning.', other: '' },
  rentalIdCheck: 'Bring your ID to the pickup: it is only looked at, never copied.',
  bookingTitle: 'Booking',
  bookingWhen: 'When',
  bookingWith: 'With',
  bookingWhere: 'Where',
  bookingParty: 'People',
  bookingPartyOf: '{n} people',
  bookingStatus: {
    held: 'Waiting to be confirmed',
    booked: 'Booked',
    expired: 'Expired',
    cancelled_by_customer: 'Cancelled by you',
    cancelled_by_store: 'Cancelled by the store',
    attended: 'Done',
    no_show: 'Missed',
  },
  bookingCancelUntil: 'You can cancel until {date}.',
  bookingCancel: 'Cancel the booking',
  bookingCancelSure: 'Cancel this booking?',
  bookingCancelYes: 'Yes, cancel it',
  bookingCancelled: 'The booking was cancelled.',
  bookingCancelClosed: 'The time to cancel has ended. Contact the store to change it.',
  bookingCancelNotAllowed: 'This store doesn’t take cancellations by link. Contact the store.',
  bookingCancelFailed: 'We couldn’t cancel the booking. Try again.',
  bookingMove: 'Change the time',
  bookingMoveTitle: 'Choose a new time',
  bookingMoveSave: 'Save the new time',
  bookingMoveKeep: 'Keep it as it is',
  bookingMoved: 'The time was changed.',
  bookingMoveLimit: 'You’ve changed the time as many times as allowed. Contact the store to change it again.',
  bookingMoveNotAllowed: 'This store doesn’t take changes by link. Contact the store.',
  bookingMoveFailed: 'We couldn’t change the time. Try again.',
  bookingTooMany: 'Too many requests in a short time. Wait a little and try again.',
  rentalExtend: 'Extend the rental',
  rentalExtendTitle: 'Until when?',
  rentalExtendUntil: 'Return it on',
  rentalExtendPrice: 'The return becomes {date}, and the extension costs {amount}.',
  rentalExtendConfirm: 'Confirm the extension',
  rentalExtendPlaced: 'The extension is a new order #{number}, {amount} to pay. Open it to pay.',
  rentalExtendPriceChanged: 'The price changed. Check it and confirm again.',
  rentalExtendLater: 'Choose a day after the current return.',
  rentalExtendTaken: 'The unit isn’t free until that day. Choose an earlier one.',
  rentalExtendFailed: 'We couldn’t extend the rental. Try again.',
  rentalExtendPending: 'An earlier extension is waiting for its payment. Pay it first.',
  rentalExtendClosed: 'This rental can’t be extended any more.',
  rentalExtendNotAllowed: 'This store doesn’t extend rentals from here. Contact the store.',
  rentalExtendReturnMoved: 'The return time changed. Check it and try again.',
  rentalExtendSignIn: 'Sign in again to extend the rental.',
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
    ready_for_pickup: 'Ready for pickup',
    collected: 'Collected',
  },
  status: {
    pending: 'Awaiting confirmation',
    confirmed: 'Confirmed',
    processing: 'Being prepared',
    shipped: 'Shipped',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
    returned: 'Returned',
    ready_for_pickup: 'Ready for pickup',
    collected: 'Collected',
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
