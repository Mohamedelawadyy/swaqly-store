import { describe, expect, it } from 'vitest'
import { discountPercent, formatMoney } from './money'

describe('money', () => {
  it('discount from the two prices', () => {
    expect(discountPercent(45000, 60000)).toBe(25)
    expect(discountPercent(129000, 159000)).toBe(19)
  })
  it('no discount', () => {
    expect(discountPercent(500, null)).toBeNull()
    expect(discountPercent(600, 500)).toBeNull()
    expect(discountPercent(600, 600)).toBeNull()
    expect(discountPercent(99900, 100000)).toBeNull()
  })
  it('formats minor units', () => {
    expect(formatMoney(45000, 'EGP', 'ar')).toMatch(/٤٥٠|450/)
    const en = formatMoney(45000, 'EGP', 'en')
    expect(en).toContain('450')
    expect(en).toContain('EGP')
  })
})
