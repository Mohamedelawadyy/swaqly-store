'use client'

import type { StorefrontShippingMethod } from '@/core/contract/curated'
import type { CheckoutCopy } from './copy'

/*
 * The delivery methods of the shopper's zone (backend reply 2026-12-25 §5.1): delivery, express or a pickup point.
 * Two or more: radio cards, one must be chosen. One: shown without a choice (the server takes it).
 * A pickup names where to collect. Express and pickup never promise free shipping (the server says so per method).
 */

export const METHODS_ID = 'plt-delivery-methods'

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''))

type Props = {
  number: number
  methods: StorefrontShippingMethod[]
  chosen: string | null
  error: string | null
  copy: CheckoutCopy
  money: (minor: number) => string
  onPick: (id: string) => void
}

function MethodBody({ method, copy, money }: { method: StorefrontShippingMethod; copy: CheckoutCopy; money: (minor: number) => string }) {
  const name = method.name_text ?? ''
  const point = method.pickup_point
  const place = point ? [point.name_text, point.address].filter((p) => p && p.trim()).join(' — ') : ''
  const eta = method.eta.mode === 'none' ? '' : fill(method.eta.mode === 'minutes' ? copy.methodMinutes : copy.methodDays, { min: method.eta.min, max: method.eta.max })
  const freeOver = method.free_shipping.mode === 'over_amount' && method.fee_amount > 0
  return (
    <span className="plt-pay__body plt-method__body">
      <span className="plt-method__top">
        <span className="plt-pay__title">{name}</span>
        <span className="plt-method__fee">{method.fee_amount === 0 ? copy.methodFree : money(method.fee_amount)}</span>
      </span>
      {place ? <span className="plt-method__place">{fill(copy.pickupAt, { place })}</span> : null}
      {eta ? <span className="plt-pay__hint">{eta}</span> : null}
      {freeOver ? (
        <span className="plt-pay__hint">{fill(copy.methodFreeOver, { amount: money(method.free_shipping.over_amount) })}</span>
      ) : null}
      {method.cod === 'not_allowed' ? <span className="plt-pay__hint">{copy.methodNoCod}</span> : null}
    </span>
  )
}

export function MethodPicker({ number, methods, chosen, error, copy, money, onPick }: Props) {
  const only = methods.length === 1 ? methods[0]! : null
  return (
    <section className="plt-checkout__section" aria-labelledby="plt-sec-method">
      <h2 id="plt-sec-method" className="plt-checkout__heading">
        <span className="plt-checkout__num" aria-hidden="true">
          {number}
        </span>
        {copy.deliveryMethod}
      </h2>
      {only ? (
        <div className="plt-method plt-method--only" data-method={only.id}>
          <MethodBody method={only} copy={copy} money={money} />
        </div>
      ) : (
        <div
          id={METHODS_ID}
          role="radiogroup"
          aria-labelledby="plt-sec-method"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'plt-method-error' : undefined}
          className="plt-methods"
        >
          {methods.map((method) => (
            <label key={method.id} className="plt-method">
              <input
                type="radio"
                name="shipping_method"
                value={method.id}
                checked={method.id === chosen}
                onChange={() => onPick(method.id)}
              />
              <MethodBody method={method} copy={copy} money={money} />
            </label>
          ))}
        </div>
      )}
      {error ? (
        <p id="plt-method-error" role="alert" className="plt-field-error">
          {error}
        </p>
      ) : null}
    </section>
  )
}
