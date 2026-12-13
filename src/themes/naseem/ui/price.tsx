import type { Locale } from '@/core'
import { formatMoney } from '@/core/shared/money'

interface PriceProps {
  amount: number
  compareAt: number | null
  currency: string
  locale: Locale
}

/** The price, and the old one struck through only when it is higher. */
export function Price({ amount, compareAt, currency, locale }: PriceProps) {
  return (
    <div className="nsm:flex nsm:items-baseline nsm:gap-2.5">
      <b className="nsm:text-lg">{formatMoney(amount, currency, locale)}</b>
      {compareAt !== null && compareAt > amount ? (
        <s className="nsm:text-sm nsm:text-muted">{formatMoney(compareAt, currency, locale)}</s>
      ) : null}
    </div>
  )
}
