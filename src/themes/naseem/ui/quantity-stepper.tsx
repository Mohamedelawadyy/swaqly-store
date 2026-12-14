'use client'

import { MAX_LINE_QUANTITY } from '@/core/modules/cart'

interface QuantityStepperProps {
  /** The form whose quantity input (drawn on the server, usable without JS) these buttons change. */
  formId: string
  labels: { increase: string; decrease: string }
}

const button =
  'nsm:grid nsm:size-11 nsm:place-items-center nsm:rounded-theme nsm:border nsm:border-line nsm:bg-surface nsm:text-lg nsm:font-bold nsm:shadow-soft nsm:transition nsm:hover:border-primary nsm:hover:text-primary'

/** − and + around the server's number input, kept within 1..99. */
export function QuantityStepper({ formId, labels }: QuantityStepperProps) {
  function step(by: number) {
    const form = document.getElementById(formId)
    const input = form instanceof HTMLFormElement ? form.elements.namedItem('quantity') : null
    if (!(input instanceof HTMLInputElement)) return
    const next = Math.min(MAX_LINE_QUANTITY, Math.max(1, (Number(input.value) || 1) + by))
    input.value = String(next)
  }
  return (
    <div className="nsm:flex nsm:gap-2">
      <button type="button" aria-label={labels.decrease} onClick={() => step(-1)} className={button}>
        −
      </button>
      <button type="button" aria-label={labels.increase} onClick={() => step(1)} className={button}>
        +
      </button>
    </div>
  )
}
