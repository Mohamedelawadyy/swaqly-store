import { describe, expect, it } from 'vitest'
import { formatMoney } from './money'

describe('money', () => {
  it('formats minor units', () => {
    expect(formatMoney(45000, 'EGP', 'ar')).toMatch(/٤٥٠|450/)
    const en = formatMoney(45000, 'EGP', 'en')
    expect(en).toContain('450')
    expect(en).toContain('EGP')
  })
})
