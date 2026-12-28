'use client'

import { Dialog } from 'radix-ui'
import { useEffect, useRef, useState } from 'react'
import type { PhoneProof } from '@/core/contract/curated'
import { normalizePhone, requestOtp, verifyOtp, type BotFields } from '@/core/modules/checkout'
import type { RequestContext } from '@/core/shared/http/request-context'
import type { CheckoutCopy } from './copy'

/*
 * The phone code screen (spec 2026-12-15 §7): opens over the checkout when the order needs a verified number, asks
 * for a code at once, and hands the proof back. The form behind it is untouched.
 */

type Props = {
  phone: string | null
  dial: string | null
  ctx: RequestContext
  copy: CheckoutCopy
  /** The phone input: «change number» closes the screen and lands here. */
  phoneFieldId: string
  onVerified: (proof: PhoneProof) => void
  onChangePhone: () => void
  onClose: () => void
  /** The bot check's fields for the code request (the form's token, the hidden field empty). */
  bot?: () => Promise<BotFields>
}

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''))

/** "+20 100 ••• 4567": enough of the number to recognise it, in its international form when the dial code is known. */
export function maskPhone(phone: string, dial: string | null): string {
  let digits = normalizePhone(phone)
  let prefix = ''
  if (dial && digits.startsWith(dial)) {
    prefix = dial
    digits = digits.slice(dial.length)
  } else if (dial && digits.startsWith('0')) {
    prefix = dial
    digits = digits.slice(1)
  } else if (digits.startsWith('+')) {
    return `${digits.slice(0, 4)} ••• ${digits.slice(-4)}`
  }
  if (digits.length < 8) return [prefix, digits].filter(Boolean).join(' ')
  return [prefix, digits.slice(0, 3), '•••', digits.slice(-4)].filter(Boolean).join(' ')
}

const numberFrom = (errors: unknown, key: string): number | null => {
  const value = typeof errors === 'object' && errors !== null ? (errors as Record<string, unknown>)[key] : null
  const n = Array.isArray(value) ? Number(value[0]) : Number(value)
  return Number.isFinite(n) && value !== null && value !== undefined ? n : null
}

export function OtpDialog({ phone, dial, ctx, copy, phoneFieldId, onVerified, onChangePhone, onClose, bot }: Props) {
  const changing = useRef(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [expired, setExpired] = useState(false)
  const [wait, setWait] = useState(0)
  const [checking, setChecking] = useState(false)
  const askedFor = useRef<string | null>(null)
  const open = phone !== null

  const ask = async (to: string) => {
    setError(null)
    setExpired(false)
    const result = await requestOtp(ctx, to, bot ? await bot() : { website: '' })
    if (result.ok) {
      setWait(result.data.resend_in)
      return
    }
    if (result.code === 'otp_too_soon') setWait(numberFrom(result.errors, 'retry_after') ?? 60)
    else if (result.code === 'otp_limit_reached') setError(copy.otpLimit)
    else setError(copy.otpCantSend)
  }

  // One code per opening (an effect that runs twice in development must not send two).
  useEffect(() => {
    if (!open) {
      askedFor.current = null
      return
    }
    if (askedFor.current === phone) return
    askedFor.current = phone
    setCode('')
    setError(null)
    void ask(phone)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- asks once per opening, not on every render
  }, [open, phone])

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  const verify = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!phone || checking) return
    const typed = code.trim()
    if (!/^\d{4,8}$/.test(typed)) {
      setError(copy.otpBadCode)
      return
    }
    setChecking(true)
    setError(null)
    const result = await verifyOtp(ctx, phone, typed)
    setChecking(false)
    if (result.ok) {
      onVerified(result.data)
      return
    }
    if (result.code === 'otp_invalid') {
      const left = numberFrom(result.errors, 'attempts_left')
      setError(left === null ? copy.otpInvalid.replace(/[،,].*$/, '') : fill(copy.otpInvalid, { n: left }))
    } else if (result.code === 'otp_expired') {
      setExpired(true)
      setError(copy.otpExpired)
    } else if (result.code === 'otp_limit_reached') {
      setError(copy.otpLimit)
    } else {
      setError(result.message || copy.otpCantSend)
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <Dialog.Portal>
        <Dialog.Overlay className="plt-dialog__overlay" />
        <Dialog.Content
          className="plt-dialog"
          onCloseAutoFocus={(event) => {
            // Radix gives the focus back to the confirm button; after «change number» the phone field wants it.
            if (!changing.current) return
            changing.current = false
            event.preventDefault()
            document.getElementById(phoneFieldId)?.focus()
          }}
        >
          <Dialog.Title className="plt-dialog__title">{copy.otpTitle}</Dialog.Title>
          <Dialog.Description className="plt-note">
            {fill(copy.otpSent, { phone: '' })}
            <bdi dir="ltr">{phone ? maskPhone(phone, dial) : ''}</bdi>
          </Dialog.Description>
          <form className="plt-dialog__form" onSubmit={verify} noValidate>
            <label htmlFor="plt-otp-code" className="plt-field__label">
              {copy.otpLabel}
            </label>
            <input
              id="plt-otp-code"
              className="plt-input plt-otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{4,8}"
              maxLength={8}
              dir="ltr"
              value={code}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'plt-otp-error' : undefined}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            />
            <p id="plt-otp-error" className="plt-field-error" role="status" aria-live="polite">
              {error}
            </p>
            <button type="submit" className="plt-button plt-button--wide" disabled={checking}>
              {checking ? copy.otpChecking : copy.otpSubmit}
            </button>
          </form>
          <div className="plt-dialog__actions">
            <button type="button" className="plt-link" disabled={wait > 0} onClick={() => phone && void ask(phone)}>
              {wait > 0 ? fill(copy.otpResendIn, { s: wait }) : expired ? copy.otpNew : copy.otpResend}
            </button>
            <button
              type="button"
              className="plt-link"
              onClick={() => {
                changing.current = true
                onChangePhone()
              }}
            >
              {copy.otpChangePhone}
            </button>
          </div>
          <Dialog.Close className="plt-dialog__close" aria-label={copy.close}>
            ×
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
