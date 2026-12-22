import { describe, expect, it } from 'vitest'
import { accountCopy } from './account/copy'
import { cartCopy } from './cart/copy'
import { checkoutCopy } from './checkout/copy'
import { orderCopy } from './order/copy'

describe('a restaurant says delivery, not shipping', () => {
  it('Arabic', () => {
    expect(cartCopy('ar', { delivery: true })).toMatchObject({ shipping: 'التوصيل', freeShippingLeft: 'فاضل {amount} على التوصيل المجاني' })
    expect(checkoutCopy('ar', { delivery: true })).toMatchObject({ shipping: 'التوصيل', chooseRegion: 'اختار محافظتك عشان تشوف رسوم التوصيل' })
    const order = orderCopy('ar', { delivery: true })
    expect(order.shipping).toBe('التوصيل')
    expect(order.steps.shipped).toBe('خرج للتوصيل')
    expect(order.status.shipped).toBe('خرج للتوصيل')
    expect(order.status.delivered).toBe('اتسلّم')
    expect(accountCopy('ar', { delivery: true }).status.shipped).toBe('خرج للتوصيل')
  })

  it('English', () => {
    expect(cartCopy('en', { delivery: true })).toMatchObject({ shipping: 'Delivery', freeShippingLeft: '{amount} left for free delivery' })
    expect(checkoutCopy('en', { delivery: true })).toMatchObject({ shipping: 'Delivery', chooseRegion: 'Choose your governorate to see the delivery fee' })
    const order = orderCopy('en', { delivery: true })
    expect([order.shipping, order.steps.shipped, order.status.shipped]).toEqual(['Delivery', 'Out for delivery', 'Out for delivery'])
    expect(accountCopy('en', { delivery: true }).status.shipped).toBe('Out for delivery')
  })

  it('every other store: the same words as before', () => {
    expect(cartCopy('ar')).toBe(cartCopy('ar', { delivery: false }))
    expect(cartCopy('ar').shipping).toBe('الشحن')
    expect(orderCopy('en').status.shipped).toBe('Shipped')
    expect(accountCopy('ar').status.shipped).toBe('اتشحن')
    expect(checkoutCopy('ar').shipping).toBe('الشحن')
  })
})
