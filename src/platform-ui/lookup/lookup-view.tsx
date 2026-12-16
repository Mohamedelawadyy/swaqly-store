'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { findOrder } from '@/core/modules/checkout/orders.api'
import { localizedHref, type Locale } from '@/core/shared/i18n'
import type { LookupCopy } from './copy'
import { readLookup, type LookupInput, type LookupProblem } from './lookup-form'

/*
 * The order lookup (spec 2026-12-16 §4): for someone who lost the tracking link. Asked from the browser (the limit is
 * per device); a found order opens its page by its token.
 */

type Props = {
  apiUrl: string
  store: string
  locale: Locale
  deviceId: string | null
  whatsapp?: string | null
  copy: LookupCopy
  /** Tests pass their own; the page leaves for the order page. */
  navigate?: (url: string) => void
}

type Field = keyof LookupInput
const goTo = (url: string) => location.assign(url)

export function LookupView({ apiUrl, store, locale, deviceId, whatsapp, copy, navigate = goTo }: Props) {
  const [values, setValues] = useState<LookupInput>({ number: '', phone: '' })
  const [errors, setErrors] = useState<Partial<Record<Field, LookupProblem>>>({})
  const [alert, setAlert] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)

  // Typed before the page woke up (a slow phone): the fields already hold it, so keep it rather than lose it.
  useEffect(() => {
    const typed = (id: Field) => (document.getElementById(`plt-lookup-${id}`) as HTMLInputElement | null)?.value ?? ''
    const early = { number: typed('number'), phone: typed('phone') }
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- what was typed before hydration is only in the DOM */
    if (early.number || early.phone) setValues((v) => ({ number: v.number || early.number, phone: v.phone || early.phone }))
  }, [])

  const label = { number: copy.number, phone: copy.phone }
  const message = (field: Field, problem: LookupProblem) =>
    problem === 'required' ? copy.required.replace('{field}', label[field]) : field === 'number' ? copy.numberInvalid : copy.phoneInvalid

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busyRef.current) return
    const read = readLookup(values)
    if (!read.ok) {
      setErrors(read.errors)
      setAlert(null)
      const first: Field = read.errors.number ? 'number' : 'phone'
      document.getElementById(`plt-lookup-${first}`)?.focus()
      return
    }
    setErrors({})
    setAlert(null)
    busyRef.current = true
    setBusy(true)
    const result = await findOrder({ apiUrl, store, locale, deviceId: deviceId ?? undefined }, read.number, read.phone)
    if (result.ok) {
      navigate(localizedHref(locale, `/orders/track/${encodeURIComponent(result.data.tracking_token)}`))
      return
    }
    busyRef.current = false
    setBusy(false)
    setAlert(result.status === 404 || result.status === 422 ? copy.notFound : result.status === 429 ? copy.tooMany : copy.failed)
  }

  const field = (id: Field, type: 'text' | 'tel', hint: string, extra: { inputMode: 'numeric' | 'tel'; autoComplete: string }) => {
    const domId = `plt-lookup-${id}`
    const problem = errors[id]
    return (
      <div className="plt-field">
        <label htmlFor={domId} className="plt-field__label">
          {label[id]}
        </label>
        <input
          id={domId}
          name={id}
          type={type}
          dir="ltr"
          className="plt-input"
          required
          aria-required
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? `${domId}-error` : `${domId}-hint`}
          value={values[id]}
          onChange={(e) => setValues((v) => ({ ...v, [id]: e.target.value }))}
          {...extra}
        />
        {problem ? (
          <p id={`${domId}-error`} className="plt-field-error">
            {message(id, problem)}
          </p>
        ) : (
          <p id={`${domId}-hint`} className="plt-note">
            {hint}
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="plt-page plt-lookup">
      <h1 className="plt-cart__title">{copy.title}</h1>
      <p className="plt-lookup__lead">{copy.lead}</p>
      <form className="plt-lookup__form" noValidate onSubmit={(e) => void submit(e)}>
        {field('number', 'text', copy.numberHint, { inputMode: 'numeric', autoComplete: 'off' })}
        {field('phone', 'tel', copy.phoneHint, { inputMode: 'tel', autoComplete: 'tel' })}
        {alert ? (
          <p role="alert" className="plt-alert">
            {alert}
          </p>
        ) : null}
        <button type="submit" className="plt-button" disabled={busy} aria-describedby={busy ? 'plt-lookup-busy' : undefined}>
          {copy.find}
        </button>
        {busy ? (
          <p id="plt-lookup-busy" className="plt-note" role="status">
            {copy.finding}
          </p>
        ) : null}
      </form>
      {whatsapp ? (
        <a className="plt-lookup__help" href={`https://wa.me/${whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">
          {copy.whatsapp}
        </a>
      ) : null}
    </div>
  )
}
