import type { Locale } from '../../shared/i18n'

/**
 * A services store books a day and an hour instead of a cart (spec 2026-12-22 services booking). The backend has no
 * booking system yet (backend-requests §6): the hours are fixed here and the time rides on the order's customer_notes.
 */
export function isServices(store: { blueprint?: string | null }): boolean {
  return store.blueprint === 'services'
}

/** One bookable day in the store's time zone, with the hours (24h starts) still open on it. */
export interface BookingDay {
  date: string
  hours: number[]
}

const OPEN = 10
/** The day ends at 22:00: the last hour starts at 21:00. */
const CLOSE = 22
const DAYS = 14
const FALLBACK_ZONE = 'Africa/Cairo'

const pad = (n: number) => String(n).padStart(2, '0')

function localNow(now: Date, timeZone: string): { y: number; m: number; d: number; hour: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  return { y: get('year'), m: get('month'), d: get('day'), hour: get('hour') }
}

function zoned(now: Date, timeZone: string | null | undefined) {
  if (timeZone) {
    try {
      return localNow(now, timeZone)
    } catch {
      // An unknown zone (RangeError): the platform's own.
    }
  }
  return localNow(now, FALLBACK_ZONE)
}

/** The 14 calendar days from today; today only with the hours that have not started; a day with none left out. */
export function bookingDays(now: Date, timeZone: string | null | undefined): BookingDay[] {
  const { y, m, d, hour } = zoned(now, timeZone)
  const days: BookingDay[] = []
  for (let i = 0; i < DAYS; i++) {
    const day = new Date(Date.UTC(y, m - 1, d + i))
    const date = `${day.getUTCFullYear()}-${pad(day.getUTCMonth() + 1)}-${pad(day.getUTCDate())}`
    const hours: number[] = []
    for (let h = OPEN; h < CLOSE; h++) if (i > 0 || h > hour) hours.push(h)
    if (hours.length) days.push({ date, hours })
  }
  return days
}

const TAGS: Record<Locale, string> = { ar: 'ar-EG', en: 'en-GB' }
const PREFIX: Record<Locale, string> = { ar: 'الميعاد', en: 'Appointment' }

/** The line the merchant reads: «الميعاد: السبت ٢٦ ديسمبر، ٤:٠٠ م (2026-12-26 16:00)», always in the store's time. */
export function appointmentNote(date: string, hour: number, locale: Locale): string {
  const [y, m, d] = date.split('-').map(Number)
  const when = new Intl.DateTimeFormat(TAGS[locale], {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(Date.UTC(y!, m! - 1, d!, hour))
  return `${PREFIX[locale]}: ${when} (${date} ${pad(hour)}:00)`
}
