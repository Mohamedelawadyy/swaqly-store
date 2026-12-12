import { describe, expect, it } from 'vitest'
import { discountPercent } from './catalog.rules'

describe('discountPercent', () => {
  it('from the two prices', () => {
    expect(discountPercent(45000, 60000)).toBe(25)
    expect(discountPercent(129000, 159000)).toBe(19)
  })
  it('no real discount', () => {
    expect(discountPercent(500, null)).toBeNull()
    expect(discountPercent(600, 500)).toBeNull()
    expect(discountPercent(600, 600)).toBeNull()
    expect(discountPercent(99900, 100000)).toBeNull()
  })
})
