import type { Locale } from '@/core/shared/i18n'

/** The unsubscribe page's words ({store}: the store's name, {date}: when it changed). Nothing personal, ever. */
export interface UnsubscribeCopy {
  pageTitle: string
  needsJs: string
  title: string
  loading: string
  subscribed: string
  noMore: string
  ordersStill: string
  stop: string
  stopping: string
  keep: string
  done: string
  doneAt: string
  already: string
  invalid: string
  invalidHint: string
  backToStore: string
  failed: string
  stopFailed: string
  tooMany: string
  retry: string
}

const ar: UnsubscribeCopy = {
  pageTitle: 'إيقاف الرسائل التسويقية | {store}',
  needsJs: 'الصفحة دي محتاجة JavaScript يكون شغال في المتصفح.',
  title: 'إيقاف الرسائل التسويقية',
  loading: 'بنحمّل…',
  subscribed: 'إنت مشترك دلوقتي في رسايل العروض والجديد من {store}.',
  noMore: 'مش هتوصلك عروض أو رسايل ترويجية تاني.',
  ordersStill: 'هتفضل توصلك رسايل طلباتك (التأكيد والشحن والتتبع).',
  stop: 'أوقف الرسائل التسويقية',
  stopping: 'بنوقفها…',
  keep: 'لأ، خليني مشترك',
  done: 'تم، مش هتوصلك رسايل تسويقية من {store}',
  doneAt: 'اتسجّل التغيير في {date}. تقدر تشترك تاني في أي وقت وإنت بتطلب.',
  already: 'إنت مش مشترك في الرسايل التسويقية أصلًا.',
  invalid: 'الرابط ده مش صالح',
  invalidHint: 'اتأكد إنك فتحت الرابط كامل من الرسالة، أو كلّم المتجر.',
  backToStore: 'ارجع للمتجر',
  failed: 'حصلت مشكلة، جرّب تاني.',
  stopFailed: 'معرفناش نوقف الرسايل، جرّب تاني.',
  tooMany: 'حاولت كتير، استنى دقيقة وجرّب تاني.',
  retry: 'جرّب تاني',
}

const en: UnsubscribeCopy = {
  pageTitle: 'Stop marketing messages | {store}',
  needsJs: 'This page needs JavaScript turned on in your browser.',
  title: 'Stop marketing messages',
  loading: 'Loading…',
  subscribed: 'You’re currently subscribed to offers and news from {store}.',
  noMore: 'You won’t get offers or promotions any more.',
  ordersStill: 'You’ll still get messages about your orders (confirmation, shipping, tracking).',
  stop: 'Stop marketing messages',
  stopping: 'Stopping…',
  keep: 'No, keep me subscribed',
  done: 'Done — no more marketing messages from {store}',
  doneAt: 'Recorded on {date}. You can opt in again any time when you order.',
  already: 'You’re not subscribed to marketing messages.',
  invalid: 'This link isn’t valid',
  invalidHint: 'Make sure you opened the full link from the message, or contact the store.',
  backToStore: 'Back to the store',
  failed: 'Something went wrong. Try again.',
  stopFailed: 'We couldn’t stop the messages. Try again.',
  tooMany: 'Too many tries. Wait a minute and try again.',
  retry: 'Try again',
}

export const unsubscribeCopy = (locale: Locale): UnsubscribeCopy => (locale === 'ar' ? ar : en)
