import type { Locale } from '../i18n/locale'

/** Amounts come in minor units (piastres): 45000 EGP = 450. */
export function formatMoney(amountMinor: number, currency: string, locale: Locale): string {
  return new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
    style: 'currency',
    currency,
    maximumFractionDigits: amountMinor % 100 === 0 ? 0 : 2,
  }).format(amountMinor / 100)
}

/** Whole percent off, from the two prices; null when there is no real discount (under 1%). */
export function discountPercent(amount: number, compareAt: number | null): number | null {
  if (compareAt === null || compareAt <= amount || compareAt <= 0) return null
  const percent = Math.round(((compareAt - amount) / compareAt) * 100)
  return percent >= 1 ? percent : null
}
