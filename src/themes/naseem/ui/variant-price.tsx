'use client'

import type { Locale } from '@/core'
import { useEffect, useState, type ReactNode } from 'react'
import { findVariant } from '../rules/purchase'
import { Price } from './price'

interface PricedVariant {
  options: Record<string, string>
  in_stock: boolean
  price_amount: number
  compare_at_amount: number | null
}

interface VariantPriceProps {
  formId: string
  variants: PricedVariant[]
  optionKeys: string[]
  currency: string
  locale: Locale
  /** The server's price ("from …" when sizes cost differently), shown until a full choice matches a variant. */
  children: ReactNode
}

/** The chosen variant's own price once every option is chosen; the server's price before that. */
export function VariantPrice({ formId, variants, optionKeys, currency, locale, children }: VariantPriceProps) {
  const [chosen, setChosen] = useState<PricedVariant | null>(null)

  useEffect(() => {
    const form = document.getElementById(formId)
    if (!(form instanceof HTMLFormElement)) return
    const update = () => {
      const data = new FormData(form)
      const chosenValues: Record<string, string> = {}
      for (const key of optionKeys) {
        const value = data.get(key)
        if (typeof value === 'string') chosenValues[key] = value
      }
      setChosen(findVariant(variants, chosenValues, false))
    }
    update()
    form.addEventListener('change', update)
    return () => form.removeEventListener('change', update)
  }, [formId, variants, optionKeys])

  if (!chosen) return <>{children}</>
  return <Price amount={chosen.price_amount} compareAt={chosen.compare_at_amount} currency={currency} locale={locale} />
}
