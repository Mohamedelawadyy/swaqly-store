'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Account } from '@/core/contract/curated'
import { changePassword, getMe, updateMe } from '@/core/modules/account/account.api'
import type { SectionProps } from './section-props'
import { strongEnough } from './sections'

/*
 * Profile and security (spec 2026-12-16 §9). The name, email and offers are the shopper's to change; the phone is the
 * account itself and is only shown. Changing the password asks for the current one (a wrong one is 422 next to the
 * field, not a sign-out) and signs the other devices out.
 */

type Load = { kind: 'loading' } | { kind: 'failed' } | { kind: 'ready'; me: Account }

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function ProfileSection(props: SectionProps) {
  const { ctx, token, copy, onExpired } = props
  const [load, setLoad] = useState<Load>({ kind: 'loading' })

  useEffect(() => {
    let live = true
    void getMe(ctx, token).then((result) => {
      if (!live) return
      if (result.ok) setLoad({ kind: 'ready', me: result.data })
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
  return (
    <>
      <Details {...props} me={load.me} />
      <Password {...props} />
    </>
  )
}

function Details({ ctx, token, copy, onExpired, onCustomer, me }: SectionProps & { me: Account }) {
  const [name, setName] = useState(me.name)
  const [email, setEmail] = useState(me.email ?? '')
  const [offers, setOffers] = useState(me.marketing_consent)
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({})
  const [status, setStatus] = useState<{ saved: boolean; alert: string | null }>({ saved: false, alert: null })
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (inFlight.current) return
    const next: typeof errors = {}
    if (name.trim() === '') next.name = copy.required.replace('{name}', copy.name)
    if (email.trim() !== '' && !EMAIL.test(email.trim())) next.email = copy.emailInvalid
    setErrors(next)
    setStatus({ saved: false, alert: null })
    if (next.name || next.email) {
      document.getElementById(next.name ? 'acc-me-name' : 'acc-me-email')?.focus()
      return
    }
    inFlight.current = true
    setBusy(true)
    const result = await updateMe(ctx, token, { name: name.trim(), email: email.trim() || null, marketing_consent: offers })
    inFlight.current = false
    setBusy(false)
    if (result.ok) {
      onCustomer(result.data)
      setStatus({ saved: true, alert: null })
    } else if (result.status === 401) onExpired()
    else if (result.status === 422) {
      setErrors({ name: firstError(result.errors, 'name'), email: firstError(result.errors, 'email') })
      setStatus({ saved: false, alert: result.message || copy.failed })
    } else setStatus({ saved: false, alert: result.status === 429 ? copy.tooMany : copy.failed })
  }

  return (
    <form className="plt-account__card plt-account__form" noValidate onSubmit={(e) => void submit(e)}>
      <h2 className="plt-order__h2">{copy.profileTitle}</h2>
      <Field id="acc-me-name" label={copy.name} required error={errors.name}>
        {(a) => <input {...a} className="plt-input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />}
      </Field>
      <div className="plt-field">
        <span className="plt-field__label">{copy.phone}</span>
        <p className="plt-account__phone">
          <bdi dir="ltr">{me.phone_display}</bdi>
        </p>
        <p className="plt-note">{copy.phoneFixed}</p>
      </div>
      <Field id="acc-me-email" label={copy.email} optional={copy.optional} error={errors.email}>
        {(a) => <input {...a} type="email" dir="ltr" className="plt-input" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
      </Field>
      <label className="plt-check plt-field--wide">
        <input type="checkbox" checked={offers} onChange={(e) => setOffers(e.target.checked)} /> {copy.marketing}
      </label>
      {status.alert ? (
        <p role="alert" className="plt-alert plt-field--wide">
          {status.alert}
        </p>
      ) : null}
      <div className="plt-account__actions">
        <button type="submit" className="plt-button" disabled={busy}>
          {copy.save}
        </button>
        {status.saved ? (
          <span role="status" className="plt-note">
            {copy.saved}
          </span>
        ) : null}
      </div>
    </form>
  )
}

function Password({ ctx, token, copy, onExpired }: SectionProps) {
  const [current, setCurrent] = useState('')
  const [fresh, setFresh] = useState('')
  const [errors, setErrors] = useState<{ current?: string; fresh?: string }>({})
  const [status, setStatus] = useState<{ done: boolean; alert: string | null }>({ done: false, alert: null })
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (inFlight.current) return
    const next: typeof errors = {}
    if (current === '') next.current = copy.required.replace('{name}', copy.currentPassword)
    if (!strongEnough(fresh)) next.fresh = copy.passwordWeak
    setErrors(next)
    setStatus({ done: false, alert: null })
    if (next.current || next.fresh) {
      document.getElementById(next.current ? 'acc-pw-current' : 'acc-pw-new')?.focus()
      return
    }
    inFlight.current = true
    setBusy(true)
    const result = await changePassword(ctx, token, current, fresh)
    inFlight.current = false
    setBusy(false)
    if (result.ok) {
      setCurrent('')
      setFresh('')
      setStatus({ done: true, alert: null })
    } else if (result.status === 401) onExpired()
    else if (result.status === 422 && firstError(result.errors, 'current_password')) {
      setErrors({ current: copy.currentWrong })
      document.getElementById('acc-pw-current')?.focus()
    } else if (result.status === 422) {
      setErrors({ fresh: firstError(result.errors, 'password') ?? copy.passwordWeak })
    } else setStatus({ done: false, alert: result.status === 429 ? copy.tooMany : copy.failed })
  }

  return (
    <form className="plt-account__card plt-account__form" noValidate onSubmit={(e) => void submit(e)}>
      <h2 className="plt-order__h2">{copy.passwordTitle}</h2>
      <p className="plt-note plt-field--wide">{copy.sessionNote}</p>
      <Field id="acc-pw-current" label={copy.currentPassword} required error={errors.current}>
        {(a) => <input {...a} type="password" dir="ltr" className="plt-input" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />}
      </Field>
      <Field id="acc-pw-new" label={copy.newPassword} required error={errors.fresh} hint={copy.passwordHint}>
        {(a) => <input {...a} type="password" dir="ltr" className="plt-input" autoComplete="new-password" value={fresh} onChange={(e) => setFresh(e.target.value)} />}
      </Field>
      {status.alert ? (
        <p role="alert" className="plt-alert plt-field--wide">
          {status.alert}
        </p>
      ) : null}
      <div className="plt-account__actions">
        <button type="submit" className="plt-button" disabled={busy}>
          {copy.updatePassword}
        </button>
        {status.done ? (
          <span role="status" className="plt-note">
            {copy.passwordChanged}
          </span>
        ) : null}
      </div>
    </form>
  )
}

type InputAttrs = { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string; required?: boolean }

function Field(props: {
  id: string
  label: string
  required?: boolean
  optional?: string
  error?: string
  hint?: string
  children: (attrs: InputAttrs) => React.ReactNode
}) {
  const { id, label, required, optional, error, hint, children } = props
  const described = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div className="plt-field">
      <label htmlFor={id} className="plt-field__label">
        {label}
        {required ? (
          <span className="plt-field__mark" aria-hidden="true">
            {' '}
            *
          </span>
        ) : optional ? (
          <span className="plt-field__optional"> ({optional})</span>
        ) : null}
      </label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': described, required })}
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

function firstError(errors: unknown, key: string): string | undefined {
  const value = typeof errors === 'object' && errors !== null ? (errors as Record<string, unknown>)[key] : null
  return Array.isArray(value) && typeof value[0] === 'string' ? value[0] : undefined
}
