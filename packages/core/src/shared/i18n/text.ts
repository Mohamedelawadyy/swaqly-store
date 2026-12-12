import type { Bilingual } from '../../contract'
import type { Locale } from './locale'

/** The text in the asked language, else the other one; null when there is nothing to show. */
/** Category names may lack a language (Partial), product names arrive already translated (string). */
export type TextValue = Bilingual | Partial<Record<Locale, string | null>> | string | null | undefined

export function pickText(value: TextValue, locale: Locale): string | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'string') return value.trim() ? value : null
  const other: Locale = locale === 'ar' ? 'en' : 'ar'
  const first = value[locale]?.trim() ? value[locale] : value[other]
  return first?.trim() ? first : null
}
