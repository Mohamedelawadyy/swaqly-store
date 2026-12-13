'use client'

import { addToCart } from '@/core/modules/cart'
import { useEffect, useState } from 'react'
import { cn } from './cn'

interface Variant {
  id: string
  options: Record<string, string>
  in_stock: boolean
}

interface AddToCartProps {
  /** The server-drawn form holding the option radios and the quantity. */
  formId: string
  productId: string
  variants: Variant[]
  /** Every option the shopper must choose, e.g. ['size']. */
  optionKeys: string[]
  optionNames: Record<string, string>
  /** pickOption is a template: {name} is replaced with the option's name. */
  labels: { add: string; added: string; pickOption: string; cantSave: string }
  /** The phone's sticky bar: same button, no message line of its own. */
  compact?: boolean
}

type Status = { tone: 'ok' | 'error'; text: string } | null

/** The variant whose options are exactly the chosen ones, and in stock; never a near match. */
function findVariant(variants: Variant[], chosen: Record<string, string>, keys: string[]): Variant | null {
  return (
    variants.find(
      (v) => v.in_stock && Object.keys(v.options).length === keys.length && keys.every((k) => v.options[k] === chosen[k]),
    ) ?? null
  )
}

/** Reads the product form, checks every option is chosen, and saves the line to the browser's cart. */
export function AddToCart({ formId, productId, variants, optionKeys, optionNames, labels, compact }: AddToCartProps) {
  const [status, setStatus] = useState<Status>(null)

  useEffect(() => {
    if (status?.tone !== 'ok') return
    const timer = setTimeout(() => setStatus(null), 3000)
    return () => clearTimeout(timer)
  }, [status])

  function add() {
    const form = document.getElementById(formId)
    if (!(form instanceof HTMLFormElement)) return
    const data = new FormData(form)
    const chosen: Record<string, string> = {}
    for (const key of optionKeys) {
      const value = data.get(key)
      if (typeof value === 'string' && value !== '') chosen[key] = value
    }
    const missing = optionKeys.find((k) => !(k in chosen))
    const variant = variants.length > 0 ? findVariant(variants, chosen, optionKeys) : null
    if (missing !== undefined || (variants.length > 0 && !variant)) {
      const key = missing ?? optionKeys[0] ?? ''
      setStatus({ tone: 'error', text: labels.pickOption.replace('{name}', optionNames[key] ?? key) })
      form.querySelector<HTMLInputElement>(`input[name="${CSS.escape(key)}"]:not(:disabled)`)?.focus()
      return
    }
    const quantity = Number(data.get('quantity')) || 1
    const saved = addToCart(window, location.host, { product_id: productId, variant_id: variant?.id ?? null, quantity })
    setStatus(saved.ok ? { tone: 'ok', text: labels.added } : { tone: 'error', text: labels.cantSave })
  }

  return (
    <div className="nsm:flex nsm:flex-col nsm:gap-2">
      <button
        type="button"
        onClick={add}
        className={cn(
          'nsm:inline-flex nsm:min-h-12 nsm:items-center nsm:justify-center nsm:rounded-theme nsm:bg-primary nsm:px-7 nsm:font-bold nsm:text-on-primary nsm:transition nsm:hover:brightness-110',
          compact ? 'nsm:flex-1' : 'nsm:w-full',
        )}
      >
        {labels.add}
      </button>
      <p aria-live="polite" className={cn('nsm:min-h-5 nsm:text-sm', status?.tone === 'error' ? 'nsm:text-accent-text' : 'nsm:text-primary', compact && 'nsm:sr-only')}>
        {status?.text}
      </p>
    </div>
  )
}
