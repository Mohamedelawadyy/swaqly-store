'use client'

import { storageScope } from '@/core/shared/storage'
import { addToCart } from '@/core/modules/cart'
import { useEffect, useRef, useState } from 'react'
import { findVariant } from '../rules/purchase'
import { cn } from './cn'
import { go } from './navigate'
import { inputName } from './input-name'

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
  /** The product's questions (input_fields): their answers go with the line. */
  inputs?: { key: string; kind: 'text' | 'number' | 'choice' }[]
  /** pickOption is a template: {name} is replaced with the option's name. */
  labels: { add: string; added: string; pickOption: string; cantSave: string; unavailableChoice: string; full: string; answer?: string; limit?: string; limitAdded?: string }
  /** The phone's sticky bar: the same add, its message above the button; the in-page one handles the form's submit. */
  compact?: boolean
  /**
   * A services store (spec 2026-12-22 services booking): after the same option checks, go to the booking page
   * (href, localized /book) with the service, instead of saving it to the cart. from = the product's slug, for «back».
   */
  book?: { href: string; from: string }
}

type Status = { tone: 'ok' | 'error'; text: string } | null

/** Reads the product form, checks every option is chosen, and saves the line to the browser's cart. */
export function AddToCart({ formId, productId, variants, optionKeys, optionNames, inputs = [], labels, compact, book }: AddToCartProps) {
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
    const variant = variants.length > 0 ? findVariant(variants, chosen) : null
    if (variants.length > 0 && !variant) {
      const missing = optionKeys.find((k) => !(k in chosen))
      if (missing === undefined) {
        // Everything is chosen, but that combination is sold out: asking to choose again would be wrong.
        setStatus({ tone: 'error', text: labels.unavailableChoice })
        return
      }
      setStatus({ tone: 'error', text: labels.pickOption.replace('{name}', optionNames[missing] ?? missing) })
      form.querySelector<HTMLInputElement>(`input[name="${CSS.escape(missing)}"]:not(:disabled)`)?.focus()
      return
    }
    // The answers: the browser's own checks first (required, length, range), with its message on the field.
    const answers: Record<string, string | number> = {}
    for (const field of inputs) {
      const el = form.elements.namedItem(inputName(field.key))
      if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement)) continue
      if (!el.checkValidity()) {
        setStatus({ tone: 'error', text: labels.answer ?? el.validationMessage })
        el.focus()
        el.reportValidity()
        return
      }
      const value = el.value.trim()
      if (value === '') continue
      answers[field.key] = field.kind === 'number' ? Number(value) : value
    }
    const answered = Object.keys(answers).length > 0 ? { inputs: answers } : {}
    if (book) {
      const query = new URLSearchParams({ product: productId })
      if (variant) query.set('variant', variant.id)
      if (answered.inputs) query.set('inputs', JSON.stringify(answered.inputs))
      query.set('from', book.from)
      go(`${book.href}?${query.toString()}`)
      return
    }
    const quantity = Number(data.get('quantity')) || 1
    const saved = addToCart(window, storageScope(window), { product_id: productId, variant_id: variant?.id ?? null, quantity, ...answered })
    const limitText = (template: string | undefined, added: number) =>
      saved.ok && template ? template.replace('{n}', String(saved.limit)).replace('{added}', String(added)) : null
    if (!saved.ok) setStatus({ tone: 'error', text: labels.cantSave })
    // Nothing added: the store's most per order already in the cart (reply §1.6), or the most a line can hold.
    else if (saved.added === 0) setStatus({ tone: 'error', text: (saved.limited && limitText(labels.limit, 0)) || labels.full })
    // Less than asked for went in: the store's limit cut it.
    else if (saved.limited) setStatus({ tone: 'ok', text: limitText(labels.limitAdded, saved.added) ?? labels.added })
    else setStatus({ tone: 'ok', text: labels.added })
  }

  // Enter in the quantity box submits the form: add instead of letting the browser reload the page with a query.
  const addRef = useRef(add)
  useEffect(() => {
    addRef.current = add
  })
  useEffect(() => {
    if (compact) return
    const form = document.getElementById(formId)
    if (!(form instanceof HTMLFormElement)) return
    const onSubmit = (event: SubmitEvent) => {
      event.preventDefault()
      addRef.current()
    }
    form.addEventListener('submit', onSubmit)
    return () => form.removeEventListener('submit', onSubmit)
  }, [formId, compact])

  const message = (
    <p
      aria-live="polite"
      className={cn(
        'nsm:text-sm',
        status?.tone === 'error' ? 'nsm:text-accent-text' : 'nsm:text-primary',
        compact ? !status && 'nsm:sr-only' : 'nsm:min-h-5',
      )}
    >
      {status?.text}
    </p>
  )

  return (
    <div className="nsm:flex nsm:flex-col nsm:gap-2">
      {compact ? message : null}
      <button
        type="button"
        onClick={add}
        className={cn(
          'nsm:inline-flex nsm:min-h-12 nsm:items-center nsm:justify-center nsm:gap-2 nsm:whitespace-nowrap nsm:rounded-theme nsm:bg-brand nsm:px-7 nsm:font-bold nsm:text-on-primary nsm:shadow-brand nsm:transition nsm:duration-200 nsm:hover:brightness-110 nsm:motion-safe:hover:-translate-y-0.5 nsm:active:translate-y-0',
          compact ? 'nsm:flex-1' : 'nsm:w-full',
        )}
      >
        {/* No icon in the phone's sticky bar: the label needs the room. */}
        {compact || book ? null : (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M5 7h14l-1.5 12h-11z" />
            <path d="M9 7a3 3 0 0 1 6 0" />
          </svg>
        )}
        {labels.add}
      </button>
      {compact ? null : message}
    </div>
  )
}
