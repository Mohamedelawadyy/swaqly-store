import { describe, expect, it } from 'vitest'
import { appointmentNote } from '@/core/modules/booking'
import { checkoutCopy } from './checkout/copy'
import { orderCopy } from './order/copy'

describe('a services store books, it does not check out', () => {
  it('Arabic', () => {
    expect(checkoutCopy('ar', { booking: true })).toMatchObject({
      title: 'احجز ميعاد',
      pageTitle: 'احجز ميعاد | {store}',
      placeOrder: 'احجز الميعاد',
      backToCart: 'ارجع للخدمة',
      appointment: 'الميعاد',
      pickDay: 'اختار اليوم',
      pickHour: 'اختار الساعة',
      chooseSlot: 'اختار اليوم والساعة',
      noService: 'اختار خدمة الأول',
    })
    expect(orderCopy('ar', { booking: true }).thanksNote).toBe('طلب الحجز وصل، المتجر هيكلمك يأكد الميعاد')
  })

  it('English', () => {
    expect(checkoutCopy('en', { booking: true })).toMatchObject({
      title: 'Book a time',
      placeOrder: 'Book',
      backToCart: 'Back to the service',
      chooseSlot: 'Choose a day and time',
      noService: 'Choose a service first',
    })
    expect(orderCopy('en', { booking: true }).thanksNote).toBe(
      'Your booking request is in. The store will call you to confirm the time.',
    )
  })

  it('the note and the section share one word', () => {
    expect(appointmentNote('2026-12-26', 10, 'ar').startsWith(`${checkoutCopy('ar').appointment}: `)).toBe(true)
    expect(appointmentNote('2026-12-26', 10, 'en').startsWith(`${checkoutCopy('en').appointment}: `)).toBe(true)
  })

  it('every other store: the same words as before', () => {
    expect(checkoutCopy('ar').title).toBe('إتمام الطلب')
    expect(checkoutCopy('ar', { delivery: true }).placeOrder).toBe('تأكيد الطلب')
    expect(orderCopy('ar').thanksNote).toBe('المتجر هيتواصل معاك يأكد الطلب قريب.')
  })
})
