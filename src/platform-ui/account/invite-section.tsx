'use client'

import { useEffect, useRef, useState } from 'react'
import type { LoyaltySummary } from '@/core/contract/curated'
import { getLoyalty } from '@/core/modules/account/loyalty.api'
import { localizedHref } from '@/core/shared/i18n'
import { formatMoney } from '@/core/shared/money'
import type { SectionProps } from './section-props'

/*
 * «ادعي صاحبك» (spec 2026-12-17 §6): what the friend and the shopper each get, the code, and the link to send. The link
 * is this store's home with ?ref=; the proxy keeps the code until the friend's checkout.
 */

type Load = { kind: 'loading' } | { kind: 'failed' } | { kind: 'ready'; referral: LoyaltySummary['referral']; currency: string }

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''))

export function InviteSection({ ctx, token, locale, copy, onExpired }: SectionProps) {
  const [load, setLoad] = useState<Load>({ kind: 'loading' })
  const [copied, setCopied] = useState(false)
  const field = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let live = true
    void getLoyalty(ctx, token).then((result) => {
      if (!live) return
      if (result.ok) setLoad({ kind: 'ready', referral: result.data.referral, currency: result.data.credit.currency })
      else if (result.status === 401) onExpired()
      else setLoad({ kind: 'failed' })
    })
    return () => {
      live = false
    }
  }, [ctx, token, onExpired])

  if (load.kind === 'loading') {
    return (
      <p className="plt-note" role="status">
        {copy.loading}
      </p>
    )
  }
  if (load.kind === 'failed') {
    return (
      <div className="plt-account__card">
        <p role="alert" className="plt-alert">
          {copy.failed}
        </p>
      </div>
    )
  }

  const { referral, currency } = load
  if (!referral.enabled || !referral.code) {
    return (
      <div className="plt-account__card">
        <p className="plt-unsub__done">{copy.inviteOff}</p>
      </div>
    )
  }

  const money = (minor: number) => formatMoney(minor, currency, locale)
  const num = (n: number) => new Intl.NumberFormat(locale).format(n)
  const link = `${location.origin}${localizedHref(locale, '/')}?ref=${encodeURIComponent(referral.code)}`
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      // No clipboard here: select the link so it can be copied by hand.
      field.current?.select()
    }
  }

  const share = () => {
    void navigator.share({ url: link, text: fill(copy.shareText, { amount: money(referral.friend_discount_amount) }) }).catch(() => {})
  }

  return (
    <section className="plt-account__card plt-account__invite" aria-labelledby="acc-invite">
      <h2 id="acc-invite" className="plt-order__h2">
        {fill(copy.inviteTitle, { friend: money(referral.friend_discount_amount), reward: money(referral.reward_amount) })}
      </h2>
      <p>{copy.inviteHow}</p>
      {referral.min_order_amount > 0 ? <p className="plt-note">{fill(copy.inviteMin, { amount: money(referral.min_order_amount) })}</p> : null}
      <div className="plt-account__code">
        <span className="plt-account__label">{copy.inviteCode}</span>
        <b dir="ltr">{referral.code}</b>
      </div>
      <div className="plt-field">
        <label htmlFor="acc-invite-link" className="plt-field__label">
          {copy.inviteLink}
        </label>
        <input id="acc-invite-link" ref={field} className="plt-input" dir="ltr" readOnly value={link} onFocus={(e) => e.target.select()} />
      </div>
      <div className="plt-account__actions">
        <button type="button" className="plt-button" onClick={() => void copyLink()}>
          {copy.copyLink}
        </button>
        {canShare ? (
          <button type="button" className="plt-button plt-button--quiet" onClick={share}>
            {copy.share}
          </button>
        ) : null}
        {copied ? (
          <span role="status" className="plt-account__done">
            {copy.copied}
          </span>
        ) : null}
      </div>
      <p className="plt-note">
        {fill(copy.inviteStats, { invited: num(referral.invited_count), rewarded: num(referral.rewarded_count), earned: money(referral.earned_amount) })}
      </p>
    </section>
  )
}
