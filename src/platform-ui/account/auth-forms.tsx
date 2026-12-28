'use client'

import { storageScope } from '@/core/shared/storage'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { CustomerSession, PhoneProof } from '@/core/contract/curated'
import { login, register, resetPassword } from '@/core/modules/account/account.api'
import { readPhoneProof, requestOtp, savePhoneProof, verifyOtp } from '@/core/modules/checkout'
import type { CallFailure } from '@/core/modules/checkout'
import type { RequestContext } from '@/core/shared/http/request-context'
import { dialCode } from '../checkout/field'
import { useFormToken } from '../checkout/form-token'
import { readPhone } from '../lookup/lookup-form'
import type { AccountCopy } from './copy'
import { strongEnough, type AuthScreen } from './sections'

/*
 * Signing in (spec 2026-12-16 §6): mobile + password, no code; sign up and forgot password confirm the number with a
 * code first (or a proof the browser still holds from checkout), then ask for the rest. Every form sends one request
 * at a time and says what went wrong next to the field or in an alert.
 */

type Common = {
  ctx: RequestContext
  copy: AccountCopy
  country: string
  onSignedIn: (session: CustomerSession) => void
  onScreen: (screen: AuthScreen) => void
  /** store.order_protection.bot_check is on: the code request carries the form's token (reply §1.6). */
  botCheck?: boolean
}

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''))

const numberFrom = (errors: unknown, key: string): number | null => {
  const value = typeof errors === 'object' && errors !== null ? (errors as Record<string, unknown>)[key] : null
  const n = Array.isArray(value) ? Number(value[0]) : Number(value)
  return value !== null && value !== undefined && Number.isFinite(n) ? n : null
}

/** The first message the backend put on a field, if any. */
const fieldMessage = (errors: unknown, key: string): string | null => {
  const value = typeof errors === 'object' && errors !== null ? (errors as Record<string, unknown>)[key] : null
  return Array.isArray(value) && typeof value[0] === 'string' ? value[0] : null
}

/** Counts down once a second from what it is set to; 0 is done. */
function useCountdown(): [number, (s: number) => void] {
  const [left, setLeft] = useState(0)
  useEffect(() => {
    if (left <= 0) return
    const timer = setTimeout(() => setLeft((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [left])
  return [left, setLeft]
}

// ── Fields ──────────────────────────────────────────────────────────────────

type InputProps = {
  id: string
  label: string
  value: string
  error?: string | null
  hint?: string
  onChange: (value: string) => void
}

function TextField({ id, label, value, error, hint, onChange, type = 'text', autoComplete, optional }: InputProps & { type?: string; autoComplete?: string; optional?: string }) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div className="plt-field">
      <label htmlFor={id} className="plt-field__label">
        {label}
        {optional ? <span className="plt-field__optional"> ({optional})</span> : null}
      </label>
      <input
        id={id}
        className="plt-input"
        type={type}
        dir={type === 'email' || type === 'password' ? 'ltr' : undefined}
        autoComplete={autoComplete}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? (
        <p id={`${id}-error`} className="plt-field-error">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="plt-note">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

function PhoneField({ id, label, value, error, onChange, country }: InputProps & { country: string }) {
  const dial = dialCode(country)
  return (
    <div className="plt-field">
      <label htmlFor={id} className="plt-field__label">
        {label}
      </label>
      <div className="plt-phone" dir="ltr">
        {dial ? (
          <span className="plt-phone__code" aria-hidden="true">
            {dial}
          </span>
        ) : null}
        <input
          id={id}
          className="plt-input"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          dir="ltr"
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
      {error ? (
        <p id={`${id}-error`} className="plt-field-error">
          {error}
        </p>
      ) : null}
    </div>
  )
}

function Alert({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="plt-alert">
      {children}
    </p>
  )
}

const focus = (id: string) => document.getElementById(id)?.focus()

// ── Sign in ─────────────────────────────────────────────────────────────────

export function SignIn({ ctx, copy, country, onSignedIn, onScreen }: Common) {
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ phone?: string; password?: string }>({})
  const [alert, setAlert] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [locked, setLocked] = useCountdown()
  const inFlight = useRef(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (inFlight.current) return
    const read = readPhone(phone)
    const next: typeof errors = {}
    if (read === '') next.phone = fill(copy.required, { name: copy.phone })
    else if (read === null) next.phone = copy.phoneInvalid
    if (password === '') next.password = fill(copy.required, { name: copy.password })
    setErrors(next)
    if (next.phone || next.password) {
      focus(next.phone ? 'acc-phone' : 'acc-password')
      return
    }
    inFlight.current = true
    setBusy(true)
    setAlert(null)
    const result = await login(ctx, read!, password)
    inFlight.current = false
    setBusy(false)
    if (result.ok) return onSignedIn(result.data)
    if (result.status === 401) setAlert(copy.wrongCredentials)
    else if (result.status === 429) {
      const s = numberFrom(result.errors, 'retry_after') ?? 60
      setLocked(s)
      setAlert(fill(copy.locked, { s }))
    } else if (result.status === 422) {
      setErrors({ phone: fieldMessage(result.errors, 'phone') ?? undefined, password: fieldMessage(result.errors, 'password') ?? undefined })
      setAlert(result.message || copy.failed)
    } else setAlert(copy.failed)
  }

  return (
    <section className="plt-account__auth">
      <h1 className="plt-cart__title">{copy.signInTitle}</h1>
      <p className="plt-lookup__lead">{copy.signInLead}</p>
      <form className="plt-lookup__form" noValidate onSubmit={(e) => void submit(e)}>
        <PhoneField id="acc-phone" label={copy.phone} value={phone} error={errors.phone} country={country} onChange={setPhone} />
        <TextField id="acc-password" label={copy.password} type="password" autoComplete="current-password" value={password} error={errors.password} onChange={setPassword} />
        {alert ? <Alert>{locked > 0 ? fill(copy.locked, { s: locked }) : alert}</Alert> : null}
        <button type="submit" className="plt-button" disabled={busy || locked > 0}>
          {copy.signIn}
        </button>
        <button type="button" className="plt-link" onClick={() => onScreen('reset')}>
          {copy.forgot}
        </button>
      </form>
      <p className="plt-account__switch">
        {copy.noAccount}{' '}
        <button type="button" className="plt-link" onClick={() => onScreen('register')}>
          {copy.createAccount}
        </button>
      </p>
    </section>
  )
}

// ── The number and its code ─────────────────────────────────────────────────

type Proof = { phone: string; token: string }

/**
 * Step one and two of sign up and reset: the number, then its code (skipped when the browser still holds a proof for
 * that number from checkout). Hands back the proof and whether the number has an account (null when not known).
 */
function ConfirmPhone({
  ctx,
  copy,
  country,
  onConfirmed,
  submitLabel,
  botCheck = false,
}: Pick<Common, 'ctx' | 'copy' | 'country' | 'botCheck'> & { onConfirmed: (proof: Proof, hasAccount: boolean | null) => void; submitLabel: string }) {
  // Taken when the number's form opens: the sign-up and reset forms are protected like the checkout.
  const formToken = useFormToken(ctx, botCheck)
  const [phone, setPhone] = useState('')
  const [asked, setAsked] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [alert, setAlert] = useState<string | null>(null)
  const [expired, setExpired] = useState(false)
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useCountdown()
  const inFlight = useRef(false)

  const send = async (to: string): Promise<boolean> => {
    setAlert(null)
    setExpired(false)
    const result = await requestOtp(ctx, to, await formToken.take())
    if (result.ok) {
      setWait(result.data.resend_in)
      return true
    }
    if (result.code === 'order_not_accepted') formToken.forget()
    if (result.code === 'otp_too_soon') {
      setWait(numberFrom(result.errors, 'retry_after') ?? 60)
      return true
    }
    setAlert(result.code === 'otp_limit_reached' ? copy.codeLimit : copy.codeCantSend)
    return false
  }

  async function submitPhone(e: FormEvent) {
    e.preventDefault()
    if (inFlight.current) return
    const read = readPhone(phone)
    if (!read) {
      setError(read === '' ? fill(copy.required, { name: copy.phone }) : copy.phoneInvalid)
      focus('acc-phone')
      return
    }
    setError(null)
    const saved = readPhoneProof(window, storageScope(window), read)
    if (saved) return onConfirmed({ phone: read, token: saved }, null)
    inFlight.current = true
    setBusy(true)
    const sent = await send(read)
    inFlight.current = false
    setBusy(false)
    if (sent) {
      setCode('')
      setAsked(read)
    }
  }

  async function submitCode(e: FormEvent) {
    e.preventDefault()
    if (inFlight.current || !asked) return
    const typed = code.trim()
    if (!/^\d{4,8}$/.test(typed)) {
      setError(copy.codeBad)
      return
    }
    inFlight.current = true
    setBusy(true)
    setError(null)
    const result = await verifyOtp(ctx, asked, typed)
    inFlight.current = false
    setBusy(false)
    if (result.ok) {
      keepProof(result.data, asked)
      return onConfirmed({ phone: asked, token: result.data.verification_token }, result.data.has_account)
    }
    codeFailure(result)
  }

  const keepProof = (proof: PhoneProof, typed: string) =>
    savePhoneProof(window, storageScope(window), { phone: proof.phone, typed, token: proof.verification_token, expires_at: proof.expires_at })

  const codeFailure = (result: CallFailure) => {
    if (result.code === 'otp_invalid') {
      const left = numberFrom(result.errors, 'attempts_left')
      setError(left === null ? copy.codeInvalid.replace(/[،,].*$/, '') : fill(copy.codeInvalid, { n: left }))
    } else if (result.code === 'otp_expired') {
      setExpired(true)
      setError(copy.codeExpired)
    } else if (result.code === 'otp_limit_reached') setError(copy.codeLimit)
    else setError(result.status === 0 || result.status >= 500 ? copy.failed : result.message || copy.failed)
  }

  if (asked === null) {
    return (
      <form className="plt-lookup__form" noValidate onSubmit={(e) => void submitPhone(e)}>
        <PhoneField id="acc-phone" label={copy.phone} value={phone} error={error} country={country} onChange={setPhone} />
        {alert ? <Alert>{alert}</Alert> : null}
        <button type="submit" className="plt-button" disabled={busy}>
          {submitLabel}
        </button>
      </form>
    )
  }

  return (
    <form className="plt-lookup__form" noValidate onSubmit={(e) => void submitCode(e)}>
      <p className="plt-note">
        {copy.codeSent}
        <bdi dir="ltr">{asked}</bdi>
      </p>
      <div className="plt-field">
        <label htmlFor="acc-code" className="plt-field__label">
          {copy.codeLabel}
        </label>
        <input
          id="acc-code"
          className="plt-input plt-otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={8}
          dir="ltr"
          value={code}
          aria-invalid={error ? true : undefined}
          aria-describedby="acc-code-error"
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
        />
        <p id="acc-code-error" className="plt-field-error" role="status" aria-live="polite">
          {error}
        </p>
      </div>
      {alert ? <Alert>{alert}</Alert> : null}
      <button type="submit" className="plt-button" disabled={busy}>
        {copy.codeCheck}
      </button>
      <div className="plt-dialog__actions">
        <button type="button" className="plt-link" disabled={wait > 0} onClick={() => void send(asked)}>
          {wait > 0 ? fill(copy.codeResendIn, { s: wait }) : expired ? copy.codeNew : copy.codeResend}
        </button>
        <button
          type="button"
          className="plt-link"
          onClick={() => {
            setAsked(null)
            setError(null)
          }}
        >
          {copy.changePhone}
        </button>
      </div>
    </form>
  )
}

function Steps({ copy, at }: { copy: AccountCopy; at: 'phone' | 'code' | 'details' }) {
  const order = ['phone', 'code', 'details'] as const
  return (
    <ol className="plt-account__steps" aria-label={copy.stepsLabel}>
      {order.map((step, i) => (
        <li key={step} aria-current={step === at ? 'step' : undefined} className={step === at ? 'is-current' : undefined}>
          <span aria-hidden="true">{i + 1}</span> {copy.steps[step]}
        </li>
      ))}
    </ol>
  )
}

// ── Sign up ─────────────────────────────────────────────────────────────────

export function SignUp({ ctx, copy, country, onSignedIn, onScreen, botCheck }: Common) {
  const [proof, setProof] = useState<Proof | null>(null)
  const [taken, setTaken] = useState(false)
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [email, setEmail] = useState('')
  const [marketing, setMarketing] = useState(false)
  const [errors, setErrors] = useState<{ name?: string; password?: string; email?: string }>({})
  const [alert, setAlert] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (inFlight.current || !proof) return
    const next: typeof errors = {}
    if (name.trim() === '') next.name = fill(copy.required, { name: copy.name })
    if (!strongEnough(password)) next.password = copy.passwordWeak
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = copy.emailInvalid
    setErrors(next)
    if (next.name || next.password || next.email) {
      focus(next.name ? 'acc-name' : next.password ? 'acc-password' : 'acc-email')
      return
    }
    inFlight.current = true
    setBusy(true)
    setAlert(null)
    const result = await register(ctx, {
      verification_token: proof.token,
      name: name.trim(),
      password,
      email: email.trim() || null,
      marketing_consent: marketing || undefined,
    })
    inFlight.current = false
    setBusy(false)
    if (result.ok) return onSignedIn(result.data)
    if (result.code === 'account_exists') return setTaken(true)
    if (result.code === 'verification_expired') {
      setProof(null)
      return setAlert(copy.proofExpired)
    }
    if (result.status === 422) {
      setErrors({
        name: fieldMessage(result.errors, 'name') ?? undefined,
        password: fieldMessage(result.errors, 'password') ?? undefined,
        email: fieldMessage(result.errors, 'email') ?? undefined,
      })
    }
    setAlert(result.status === 429 ? copy.tooMany : result.status === 422 ? result.message || copy.failed : copy.failed)
  }

  const taken_ = (
    <div className="plt-lookup__form">
      <Alert>{copy.alreadyAccount}</Alert>
      <button type="button" className="plt-button" onClick={() => onScreen('login')}>
        {copy.signIn}
      </button>
      <button type="button" className="plt-link" onClick={() => onScreen('reset')}>
        {copy.forgot}
      </button>
    </div>
  )

  return (
    <section className="plt-account__auth">
      <h1 className="plt-cart__title">{copy.signUpTitle}</h1>
      <p className="plt-lookup__lead">{copy.signUpLead}</p>
      <Steps copy={copy} at={proof ? 'details' : 'phone'} />
      {alert && !proof ? <Alert>{alert}</Alert> : null}
      {taken ? (
        taken_
      ) : !proof ? (
        <ConfirmPhone
          ctx={ctx}
          copy={copy}
          country={country}
          botCheck={botCheck}
          submitLabel={copy.sendCode}
          onConfirmed={(p, hasAccount) => {
            setAlert(null)
            if (hasAccount) setTaken(true)
            else setProof(p)
          }}
        />
      ) : (
        <form className="plt-lookup__form" noValidate onSubmit={(e) => void submit(e)}>
          <p className="plt-note">
            {copy.confirmedPhone} · <bdi dir="ltr">{proof.phone}</bdi>
          </p>
          <TextField id="acc-name" label={copy.name} autoComplete="name" value={name} error={errors.name} onChange={setName} />
          <TextField
            id="acc-password"
            label={copy.password}
            type="password"
            autoComplete="new-password"
            value={password}
            error={errors.password}
            hint={copy.passwordHint}
            onChange={setPassword}
          />
          <TextField id="acc-email" label={copy.email} type="email" autoComplete="email" optional={copy.optional} value={email} error={errors.email} onChange={setEmail} />
          <label className="plt-check">
            <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} />
            <span>{copy.marketing}</span>
          </label>
          {alert ? <Alert>{alert}</Alert> : null}
          <button type="submit" className="plt-button" disabled={busy}>
            {copy.createButton}
          </button>
        </form>
      )}
      <p className="plt-account__switch">
        {copy.haveAccount}{' '}
        <button type="button" className="plt-link" onClick={() => onScreen('login')}>
          {copy.signIn}
        </button>
      </p>
    </section>
  )
}

// ── Forgot password ─────────────────────────────────────────────────────────

export function ResetPassword({ ctx, copy, country, onSignedIn, onScreen, botCheck }: Common) {
  const [proof, setProof] = useState<Proof | null>(null)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [alert, setAlert] = useState<{ text: string; signUp: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (inFlight.current || !proof) return
    if (!strongEnough(password)) {
      setError(copy.passwordWeak)
      focus('acc-new-password')
      return
    }
    setError(null)
    inFlight.current = true
    setBusy(true)
    setAlert(null)
    const result = await resetPassword(ctx, proof.token, password)
    inFlight.current = false
    setBusy(false)
    if (result.ok) return onSignedIn(result.data)
    if (result.code === 'account_not_found') return setAlert({ text: copy.noAccountForPhone, signUp: true })
    if (result.code === 'verification_expired') {
      setProof(null)
      return setAlert({ text: copy.proofExpired, signUp: false })
    }
    if (result.status === 422) setError(fieldMessage(result.errors, 'password'))
    setAlert({ text: result.status === 429 ? copy.tooMany : result.status === 422 ? result.message || copy.failed : copy.failed, signUp: false })
  }

  const alertBox = alert ? (
    <>
      <Alert>{alert.text}</Alert>
      {alert.signUp ? (
        <button type="button" className="plt-button" onClick={() => onScreen('register')}>
          {copy.createAccount}
        </button>
      ) : null}
    </>
  ) : null

  return (
    <section className="plt-account__auth">
      <h1 className="plt-cart__title">{copy.resetTitle}</h1>
      <p className="plt-lookup__lead">{copy.resetLead}</p>
      {!proof ? (
        <>
          {alertBox}
          <ConfirmPhone
            ctx={ctx}
            copy={copy}
            country={country}
            botCheck={botCheck}
            submitLabel={copy.sendCode}
            onConfirmed={(p) => {
              setAlert(null)
              setProof(p)
            }}
          />
        </>
      ) : (
        <form className="plt-lookup__form" noValidate onSubmit={(e) => void submit(e)}>
          <p className="plt-note">
            {copy.confirmedPhone} · <bdi dir="ltr">{proof.phone}</bdi>
          </p>
          <TextField
            id="acc-new-password"
            label={copy.newPassword}
            type="password"
            autoComplete="new-password"
            value={password}
            error={error}
            hint={copy.passwordHint}
            onChange={setPassword}
          />
          {alertBox}
          <button type="submit" className="plt-button" disabled={busy}>
            {copy.resetButton}
          </button>
        </form>
      )}
      <p className="plt-account__switch">
        <button type="button" className="plt-link" onClick={() => onScreen('login')}>
          {copy.signIn}
        </button>
      </p>
    </section>
  )
}
