import type { Locale } from '@/core/shared/i18n'

/** The order lookup page's words ({store}: the store's name). */
export interface LookupCopy {
  pageTitle: string
  needsJs: string
  title: string
  lead: string
  number: string
  numberHint: string
  phone: string
  phoneHint: string
  find: string
  finding: string
  required: string
  numberInvalid: string
  phoneInvalid: string
  notFound: string
  tooMany: string
  failed: string
  whatsapp: string
  /** The found order (read only) and "send me the link". */
  readOnly: string
  sendLink: string
  sendingLink: string
  linkSent: string
  linkTooMany: string
  another: string
}

const ar: LookupCopy = {
  pageTitle: 'تتبع طلبك | {store}',
  needsJs: 'الصفحة دي محتاجة JavaScript يكون شغال في المتصفح.',
  title: 'تتبع طلبك',
  lead: 'رابط متابعة الطلب موجود في رسالة التأكيد. لو مش لاقيه، اكتب رقم الطلب ورقم الموبايل اللي طلبت بيه.',
  number: 'رقم الطلب',
  numberHint: 'زي 10482',
  phone: 'رقم الموبايل',
  phoneHint: 'الرقم اللي طلبت بيه',
  find: 'دوّر على الطلب',
  finding: 'بندوّر…',
  required: 'اكتب {field}',
  numberInvalid: 'رقم الطلب أرقام بس',
  phoneInvalid: 'رقم الموبايل مش مظبوط',
  notFound: 'مالقيناش طلب بالرقم ده ورقم الموبايل ده. راجعهم وجرّب تاني.',
  tooMany: 'حاولت كتير، استنى دقيقة وجرّب تاني.',
  failed: 'حصلت مشكلة، جرّب تاني.',
  whatsapp: 'كلّم المتجر على واتساب',
  readOnly: 'ده ملخص طلبك. علشان تأكده أو تلغيه أو تقيّمه، افتح رابط التتبع اللي في رسالتك، أو اطلبه تاني من هنا.',
  sendLink: 'ابعتلي رابط التتبع',
  sendingLink: 'بنبعت…',
  linkSent: 'لو رقم الطلب والموبايل بتوع طلب عندنا، رابطه في الطريق للموبايل أو الإيميل اللي اتطلب بيه.',
  linkTooMany: 'طلبت الرابط كتير، جرّب تاني بعدين.',
  another: 'دوّر على طلب تاني',
}

const en: LookupCopy = {
  pageTitle: 'Track your order | {store}',
  needsJs: 'This page needs JavaScript turned on in your browser.',
  title: 'Track your order',
  lead: 'The tracking link is in your confirmation message. Can’t find it? Enter the order number and the mobile number you ordered with.',
  number: 'Order number',
  numberHint: 'e.g. 10482',
  phone: 'Mobile number',
  phoneHint: 'The number you ordered with',
  find: 'Find my order',
  finding: 'Looking…',
  required: 'Enter the {field}',
  numberInvalid: 'The order number is digits only',
  phoneInvalid: 'This mobile number doesn’t look right',
  notFound: 'We couldn’t find an order with this number and mobile. Check them and try again.',
  tooMany: 'Too many tries. Wait a minute and try again.',
  failed: 'Something went wrong. Try again.',
  whatsapp: 'Message the store on WhatsApp',
  readOnly:
    'Here is your order. To confirm, cancel or review it, open the tracking link in your message, or ask for it again here.',
  sendLink: 'Send me the tracking link',
  sendingLink: 'Sending…',
  linkSent: 'If the number and mobile match an order, its link is on its way to the phone or email it was placed with.',
  linkTooMany: 'You asked for the link too many times. Try again later.',
  another: 'Look up another order',
}

export const lookupCopy = (locale: Locale): LookupCopy => (locale === 'ar' ? ar : en)
