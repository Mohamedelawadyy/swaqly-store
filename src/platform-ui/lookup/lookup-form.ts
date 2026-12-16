import { normalizePhone } from '@/core/modules/checkout/phone'

export type LookupInput = { number: string; phone: string }
export type LookupProblem = 'required' | 'invalid'
export type LookupRead =
  | { ok: true; number: number; phone: string }
  | { ok: false; errors: Partial<Record<keyof LookupInput, LookupProblem>> }

/** Arabic-Indic and Persian digits as 0–9: phones type them. */
export const westernDigits = (raw: string) => raw.replace(/[٠-٩۰-۹]/g, (d) => String((d.charCodeAt(0) & 0xf) % 10))

/**
 * What the lookup form sends (spec 2026-12-16 §4): the number without "#" or spaces, digits only and above 0; the phone
 * as checkout sends it (the backend reads local or international). Nothing is sent while either is wrong.
 */
export function readLookup(input: LookupInput): LookupRead {
  const number = westernDigits(input.number).replace(/[\s#]/g, '')
  const phone = normalizePhone(westernDigits(input.phone).trim())
  const errors: Partial<Record<keyof LookupInput, LookupProblem>> = {}
  if (number === '') errors.number = 'required'
  else if (!/^\d{1,12}$/.test(number) || Number(number) < 1) errors.number = 'invalid'
  if (phone === '') errors.phone = 'required'
  else if (!/^\+?\d{6,15}$/.test(phone)) errors.phone = 'invalid'
  if (errors.number || errors.phone) return { ok: false, errors }
  return { ok: true, number: Number(number), phone }
}

/** A phone as typed → as checkout sends it; '' when empty, null when it cannot be a number. */
export function readPhone(raw: string): string | null {
  const phone = normalizePhone(westernDigits(raw).trim())
  if (phone === '') return ''
  return /^\+?\d{6,15}$/.test(phone) ? phone : null
}
