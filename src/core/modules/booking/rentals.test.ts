import { describe, expect, it } from 'vitest'
import { addDays, offsetMinutes, rentalStretch, storeToday, zonedInstant } from './rentals'

describe('rental times on the store clock', () => {
  it('an instant carries the zone’s own offset that day', () => {
    expect(zonedInstant('2026-12-27', '14:00', 'Africa/Cairo')).toBe('2026-12-27T14:00:00+02:00')
    expect(zonedInstant('2026-07-15', '14:00', 'Africa/Cairo')).toBe('2026-07-15T14:00:00+03:00')
    expect(zonedInstant('2026-12-27', '09:30', 'Asia/Riyadh')).toBe('2026-12-27T09:30:00+03:00')
    expect(zonedInstant('2026-12-27', '09:30', 'UTC')).toBe('2026-12-27T09:30:00+00:00')
    expect(offsetMinutes(new Date('2026-12-27T12:00:00Z'), 'America/New_York')).toBe(-300)
  })

  it('a stretch: first date at check-in, last date at check-out; a single day that ends early runs to the next day', () => {
    const terms = { check_in_time: '14:00', check_out_time: '12:00' }
    expect(rentalStretch('2026-12-27', '2026-12-29', terms, 'Africa/Cairo')).toEqual({
      starts_at: '2026-12-27T14:00:00+02:00',
      ends_at: '2026-12-29T12:00:00+02:00',
    })
    expect(rentalStretch('2026-12-27', '2026-12-27', terms, 'Africa/Cairo').ends_at).toBe('2026-12-28T12:00:00+02:00')
    expect(rentalStretch('2026-12-27', '2026-12-27', { check_in_time: '09:00', check_out_time: '21:00' }, 'Africa/Cairo').ends_at).toBe(
      '2026-12-27T21:00:00+02:00',
    )
  })

  it('calendar days and today in the store’s zone', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(storeToday(new Date('2026-12-26T23:30:00Z'), 'Africa/Cairo')).toBe('2026-12-27')
  })
})
