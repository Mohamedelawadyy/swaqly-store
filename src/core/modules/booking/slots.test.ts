import { describe, expect, it } from 'vitest'
import { isServices, takesBookings } from './slots'

describe('isServices', () => {
  it('only the services business type', () => {
    expect(isServices({ blueprint: 'services' })).toBe(true)
    expect(isServices({ blueprint: 'restaurant' })).toBe(false)
    expect(isServices({ blueprint: null })).toBe(false)
    expect(isServices({})).toBe(false)
  })
})

describe('takesBookings', () => {
  it('a services store, or any store with bookings on', () => {
    expect(takesBookings({ blueprint: 'services' })).toBe(true)
    expect(takesBookings({ blueprint: 'retail', capabilities: { bookings: 'on' } })).toBe(true)
    expect(takesBookings({ blueprint: 'retail', capabilities: { bookings: 'off' } })).toBe(false)
    expect(takesBookings({ blueprint: 'retail' })).toBe(false)
  })
})
