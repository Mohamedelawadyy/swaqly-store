import { describe, expect, it } from 'vitest'
import { appointmentNote, bookingDays, isServices } from './slots'

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

describe('isServices', () => {
  it('only the services business type', () => {
    expect(isServices({ blueprint: 'services' })).toBe(true)
    expect(isServices({ blueprint: 'restaurant' })).toBe(false)
    expect(isServices({ blueprint: null })).toBe(false)
    expect(isServices({})).toBe(false)
  })
})

describe('bookingDays', () => {
  it('14 days from today in the store time zone, today without the hours already started', () => {
    // 10:30 in Cairo (UTC+2 in December).
    const days = bookingDays(new Date('2026-12-22T08:30:00Z'), 'Africa/Cairo')
    expect(days).toHaveLength(14)
    expect(days[0]).toEqual({ date: '2026-12-22', hours: range(11, 21) })
    expect(days[1]).toEqual({ date: '2026-12-23', hours: range(10, 21) })
    expect(days[13]!.date).toBe('2027-01-04')
  })

  it('late in the evening today is left out, so 13 days', () => {
    // 21:30 in Cairo: the 21:00 hour has started.
    const days = bookingDays(new Date('2026-12-22T19:30:00Z'), 'Africa/Cairo')
    expect(days).toHaveLength(13)
    expect(days[0]!.date).toBe('2026-12-23')
  })

  it('the store day, not the UTC day', () => {
    // 23:30 UTC on the 22nd is 01:30 on the 23rd in Cairo.
    const days = bookingDays(new Date('2026-12-22T23:30:00Z'), 'Africa/Cairo')
    expect(days[0]).toEqual({ date: '2026-12-23', hours: range(10, 21) })
  })

  it('an unknown or missing time zone falls back to Cairo', () => {
    const now = new Date('2026-12-22T08:30:00Z')
    const cairo = bookingDays(now, 'Africa/Cairo')
    expect(bookingDays(now, 'Mars/Olympus')).toEqual(cairo)
    expect(bookingDays(now, null)).toEqual(cairo)
    expect(bookingDays(now, undefined)).toEqual(cairo)
  })
})

describe('appointmentNote', () => {
  const when = new Intl.DateTimeFormat('ar-EG', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(Date.UTC(2026, 11, 26, 16))

  it('the localized day and time, then the plain date in the store time', () => {
    expect(appointmentNote('2026-12-26', 16, 'ar')).toBe(`الميعاد: ${when} (2026-12-26 16:00)`)
  })

  it('English', () => {
    const note = appointmentNote('2026-12-26', 9, 'en')
    expect(note.startsWith('Appointment: ')).toBe(true)
    expect(note.endsWith('(2026-12-26 09:00)')).toBe(true)
  })
})
