'use client'

import type { QuoteLive } from '@/core/contract'
import { lineKey } from '@/core/modules/cart'
import { LineAnswers } from '../line-inputs'
import { DiscountRows, LineOffer } from '../offers'
import type { CheckoutCopy } from './copy'

type Props = {
  quote: QuoteLive | null
  busy: boolean
  copy: CheckoutCopy
  money: (minor: number) => string
  coupon: {
    input: string
    applied: string | null
    error: string | null
    onInput: (value: string) => void
    onApply: () => void
    onRemove: () => void
  } | null
  /** The friend's code (spec 2026-12-17 §7): code once the quote took it; note says why it went (refused, a coupon instead). */
  friend: { code: string | null; note: string | null; onRemove: () => void }
  /** Store credit, offered when the signed-in shopper has some (spec 2026-12-17 §8). */
  credit: { balance: number; using: boolean; onToggle: (use: boolean) => void } | null
  /** Why the code sent went unused, or that it replaced the offers; null otherwise. */
  codeNote?: string | null
  children: React.ReactNode
}

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''))

/** The order as the backend priced it. No total is drawn while the shipping fee is unknown (region_required). */
export function Summary({ quote, busy, copy, money, coupon, friend, credit, codeNote = null, children }: Props) {
  const codeUnused = quote?.code_state === 'not_applied'
  // The fee is not known yet: no region, or the zone's methods and none chosen (not in the total either).
  const regionRequired = quote?.shipping?.basis === 'region_required' || quote?.shipping?.basis === 'method_required'
  const methodRequired = quote?.shipping?.basis === 'method_required'
  const eta = quote?.shipping?.eta
  return (
    <section className="plt-summary plt-checkout__summary" aria-label={copy.summary} aria-busy={busy}>
      <h2 className="plt-checkout__summary-title">{copy.items}</h2>
      {quote ? (
        <ul className="plt-mini-lines">
          {quote.items.map((item) => {
            const options = Object.values(item.options ?? {}).join(' · ')
            return (
              <li key={lineKey(item)} className="plt-mini-line">
                <span className="plt-mini-line__media">
                  {item.image ? <img src={item.image} alt="" width={56} height={56} /> : null}
                  <span className="plt-mini-line__qty" dir="ltr">
                    <span className="plt-sr-only">{copy.quantity} </span>
                    {item.quantity}
                  </span>
                </span>
                <span className="plt-mini-line__body">
                  <span className="plt-mini-line__name">{item.name}</span>
                  {options ? <span className="plt-mini-line__options">{options}</span> : null}
                  <LineAnswers inputs={item.inputs ?? []} words={copy} money={money} />
                  <LineOffer item={item} words={copy} money={money} />
                </span>
                <span className="plt-mini-line__total">{money(item.total_amount)}</span>
              </li>
            )
          })}
        </ul>
      ) : null}

      {coupon ? (
        <form
          className="plt-coupon"
          onSubmit={(e) => {
            e.preventDefault()
            coupon.onApply()
          }}
        >
          <label htmlFor="plt-checkout-coupon">{copy.couponLabel}</label>
          <div className="plt-coupon__row">
            <input
              id="plt-checkout-coupon"
              className="plt-input"
              value={coupon.input}
              autoComplete="off"
              dir="ltr"
              aria-describedby={coupon.error ? 'plt-checkout-coupon-error' : undefined}
              aria-invalid={coupon.error ? true : undefined}
              onChange={(e) => coupon.onInput(e.target.value)}
            />
            <button type="submit" className="plt-button plt-button--quiet">
              {copy.couponApply}
            </button>
          </div>
          {coupon.error ? (
            <p id="plt-checkout-coupon-error" className="plt-field-error">
              {coupon.error}
            </p>
          ) : null}
          {coupon.applied && !coupon.error && codeUnused ? (
            <p className="plt-note" role="status">
              {codeNote}{' '}
              <button type="button" className="plt-link" onClick={coupon.onRemove}>
                {copy.couponRemove}
              </button>
            </p>
          ) : null}
          {coupon.applied && !coupon.error && !codeUnused ? (
            <p className="plt-note">
              {copy.couponApplied}: <bdi>{coupon.applied}</bdi>{' '}
              <button type="button" className="plt-link" onClick={coupon.onRemove}>
                {copy.couponRemove}
              </button>
            </p>
          ) : null}
        </form>
      ) : null}

      {friend.code ? (
        <p className="plt-note plt-checkout__friend">
          {fill(copy.friendApplied, { code: friend.code })}{' '}
          <button type="button" className="plt-link" onClick={friend.onRemove}>
            {copy.friendRemove}
          </button>
        </p>
      ) : null}
      {friend.note ? <p className="plt-note">{friend.note}</p> : null}
      {/* A friend's code the offers beat (no coupon box to carry the note), or a code used instead of the offers. */}
      {codeNote && !(coupon?.applied && codeUnused) ? <p className="plt-note">{codeNote}</p> : null}

      {credit ? (
        <label className="plt-checkout__credit">
          <input type="checkbox" checked={credit.using} onChange={(e) => credit.onToggle(e.target.checked)} />
          <span>{fill(copy.useCredit, { amount: money(credit.balance) })}</span>
        </label>
      ) : null}

      {quote ? (
        <dl className="plt-summary__rows">
          <div data-testid="plt-subtotal">
            <dt>{copy.subtotal}</dt>
            <dd>{money(quote.subtotal_amount)}</dd>
          </div>
          <DiscountRows quote={quote} fallback={copy.discount} money={money} />
          {quote.requires_shipping ? (
            <div data-testid="plt-shipping">
              <dt>{copy.shipping}</dt>
              <dd>{methodRequired ? copy.chooseMethod : regionRequired ? copy.chooseRegion : quote.shipping_amount === 0 ? copy.shippingFree : money(quote.shipping_amount)}</dd>
            </div>
          ) : null}
          {regionRequired ? null : (
            <>
              <div data-testid="plt-total">
                <dt>{copy.total}</dt>
                <dd>{money(quote.total_amount)}</dd>
              </div>
              {quote.credit_amount > 0 ? (
                <div data-testid="plt-credit">
                  <dt>{copy.fromCredit}</dt>
                  <dd>−{money(quote.credit_amount)}</dd>
                </div>
              ) : null}
              <div data-testid="plt-due" className="plt-summary__total">
                <dt>{copy.due}</dt>
                <dd>{money(quote.due_amount)}</dd>
              </div>
            </>
          )}
        </dl>
      ) : null}
      {quote && !regionRequired && quote.credit_amount > 0 && quote.due_amount === 0 ? <p className="plt-note">{copy.paidByCredit}</p> : null}
      {quote && !regionRequired && eta && eta.mode !== 'none' ? (
        <p className="plt-note">{fill(eta.mode === 'minutes' ? copy.etaMinutes : copy.eta, { min: eta.min, max: eta.max })}</p>
      ) : null}

      {children}
    </section>
  )
}
