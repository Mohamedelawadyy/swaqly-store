'use client'

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import type { CustomerAddress, ShippingRegions } from '@/core/contract/curated'
import { createAddress, deleteAddress, listAddresses, updateAddress, type AddressInput } from '@/core/modules/account/account.api'
import { fetchRegions } from '@/core/modules/checkout'
import type { CallResult } from '@/core/modules/checkout'
import type { AccountCopy } from './copy'
import type { SectionProps } from './section-props'

/*
 * The address book (spec 2026-12-16 §8). After any change the book is read again from the server: an edit answers a
 * new id, and removing the default moves it. The governorate is asked for only where shipping is charged by zone, the
 * same as checkout.
 */

type Load = { kind: 'loading' } | { kind: 'failed' } | { kind: 'ready'; book: CustomerAddress[] }
type Editing = { id: string | null } | null
type Parts = 'label' | 'city' | 'area' | 'street' | 'building' | 'notes' | 'region'
type Values = Record<Parts, string>

const EMPTY: Values = { label: '', city: '', area: '', street: '', building: '', notes: '', region: '' }

const fieldMessage = (errors: unknown, key: string): string | undefined => {
  const value = typeof errors === 'object' && errors !== null ? (errors as Record<string, unknown>)[key] : null
  return Array.isArray(value) && typeof value[0] === 'string' ? value[0] : undefined
}

export function AddressesSection({ ctx, token, locale, copy, onExpired }: SectionProps) {
  const [load, setLoad] = useState<Load>({ kind: 'loading' })
  const [regions, setRegions] = useState<ShippingRegions | null>(null)
  const [editing, setEditing] = useState<Editing>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const [alert, setAlert] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)

  const read = useCallback(
    () =>
      listAddresses(ctx, token).then((result): Load | null => {
        if (result.ok) return { kind: 'ready', book: result.data }
        if (result.status === 401) {
          onExpired()
          return null
        }
        return { kind: 'failed' }
      }),
    [ctx, token, onExpired],
  )

  useEffect(() => {
    let live = true
    void read().then((next) => live && next && setLoad(next))
    void fetchRegions(ctx).then((result) => live && result.ok && setRegions(result.data))
    return () => {
      live = false
    }
  }, [read, ctx])

  /** One write at a time; then the book again. false when it failed (the alert says why). */
  const write = async <T,>(call: () => Promise<CallResult<T>>, onFields?: (errors: unknown) => void): Promise<boolean> => {
    if (inFlight.current) return false
    inFlight.current = true
    setBusy(true)
    setAlert(null)
    const result = await call()
    if (result.ok) {
      const next = await read()
      if (next) setLoad(next)
    }
    inFlight.current = false
    setBusy(false)
    if (result.ok) return true
    if (result.status === 401) {
      onExpired()
      return false
    }
    if (fieldMessage(result.errors, 'address_default_required')) setAlert(copy.defaultRequired)
    else if (result.status === 422 && onFields) {
      onFields(result.errors)
      setAlert(result.message || copy.failed)
    } else setAlert(result.status === 429 ? copy.tooMany : copy.failed)
    return false
  }

  const zones = regions?.mode === 'zones' ? regions.regions : null
  const regionName = (code: string) => regions?.regions.find((r) => r.code === code)?.name_text ?? null
  const date = (iso: string) => {
    const d = new Date(iso)
    return Number.isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(d)
  }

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
        <div className="plt-account__actions">
          <button
            type="button"
            className="plt-button"
            onClick={() => {
              setLoad({ kind: 'loading' })
              void read().then((next) => next && setLoad(next))
            }}
          >
            {copy.retry}
          </button>
        </div>
      </div>
    )
  }

  const editingAddress = editing?.id ? load.book.find((a) => a.id === editing.id) ?? null : null

  if (editing) {
    return (
      <AddressForm
        copy={copy}
        title={editing.id ? copy.editAddress : copy.newAddress}
        start={editingAddress ? toValues(editingAddress) : EMPTY}
        zones={zones}
        busy={busy}
        alert={alert}
        onCancel={() => {
          setAlert(null)
          setEditing(null)
        }}
        onSave={async (values, setErrors) => {
          const input = toInput(values, !!zones)
          const done = await write(
            () => (editing.id ? updateAddress(ctx, token, editing.id, input) : createAddress(ctx, token, input)),
            (errors) => setErrors(Object.fromEntries((Object.keys(EMPTY) as Parts[]).map((k) => [k, fieldMessage(errors, k)]))),
          )
          if (done) setEditing(null)
        }}
      />
    )
  }

  return (
    <>
      {alert ? (
        <p role="alert" className="plt-alert">
          {alert}
        </p>
      ) : null}
      {load.book.length === 0 ? (
        <div className="plt-account__card">
          <p className="plt-unsub__done">{copy.addressesEmpty}</p>
        </div>
      ) : (
        <ul className="plt-account__list" aria-label={copy.addresses}>
          {load.book.map((address) => (
            <li key={address.id} className="plt-account__card">
              <div className="plt-account__row">
                <b>{address.label || address.city}</b>
                {address.is_default ? <span className="plt-badge plt-badge--confirmed">{copy.defaultBadge}</span> : null}
              </div>
              <p>
                {[address.street, address.building, address.area, address.city, address.region !== 'unknown' ? regionName(address.region) : null]
                  .filter(Boolean)
                  .join('، ')}
              </p>
              {address.notes ? <p className="plt-note">{address.notes}</p> : null}
              {address.last_used_at ? <p className="plt-note">{copy.lastUsed.replace('{date}', date(address.last_used_at))}</p> : null}
              {removing === address.id ? (
                <div className="plt-account__confirm">
                  <p>
                    <b>{copy.removeConfirm}</b>
                  </p>
                  <p className="plt-note">{copy.removeNote}</p>
                  <div className="plt-account__actions">
                    <button
                      type="button"
                      className="plt-button plt-button--danger"
                      disabled={busy}
                      onClick={() => void write(() => deleteAddress(ctx, token, address.id)).then(() => setRemoving(null))}
                    >
                      {copy.removeYes}
                    </button>
                    <button type="button" className="plt-link" onClick={() => setRemoving(null)}>
                      {copy.cancel}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="plt-account__actions">
                  <button type="button" className="plt-link" onClick={() => setEditing({ id: address.id })}>
                    {copy.edit}
                  </button>
                  <button type="button" className="plt-link" onClick={() => setRemoving(address.id)}>
                    {copy.remove}
                  </button>
                  {address.is_default ? null : (
                    <button
                      type="button"
                      className="plt-link"
                      disabled={busy}
                      onClick={() => void write(() => updateAddress(ctx, token, address.id, { is_default: true }))}
                    >
                      {copy.makeDefault}
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="plt-account__more">
        <button type="button" className="plt-button" onClick={() => setEditing({ id: null })}>
          {copy.newAddress}
        </button>
      </div>
    </>
  )
}

const toValues = (a: CustomerAddress): Values => ({
  label: a.label ?? '',
  city: a.city,
  area: a.area ?? '',
  street: a.street,
  building: a.building ?? '',
  notes: a.notes ?? '',
  region: a.region === 'unknown' ? '' : a.region,
})

/** Only what is filled in; the governorate only where it is asked for. */
function toInput(values: Values, withRegion: boolean): AddressInput {
  const input: AddressInput = {}
  for (const key of ['label', 'city', 'area', 'street', 'building', 'notes'] as const) {
    const value = values[key].trim()
    if (value) input[key] = value
  }
  if (withRegion && values.region) input.region = values.region
  return input
}

type FormProps = {
  copy: AccountCopy
  title: string
  start: Values
  zones: ShippingRegions['regions'] | null
  busy: boolean
  alert: string | null
  onCancel: () => void
  onSave: (values: Values, setErrors: (errors: Partial<Record<Parts, string | undefined>>) => void) => Promise<void>
}

function AddressForm({ copy, title, start, zones, busy, alert, onCancel, onSave }: FormProps) {
  const [values, setValues] = useState<Values>(start)
  const [errors, setErrors] = useState<Partial<Record<Parts, string | undefined>>>({})

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const required: Parts[] = zones ? ['region', 'city', 'street'] : ['city', 'street']
    const missing = required.filter((k) => values[k].trim() === '')
    if (missing.length > 0) {
      setErrors(Object.fromEntries(missing.map((k) => [k, copy.required.replace('{name}', copy[k])])))
      document.getElementById(`acc-addr-${missing[0]}`)?.focus()
      return
    }
    setErrors({})
    void onSave(values, setErrors)
  }

  const set = (key: Parts) => (e: { target: { value: string } }) => setValues((v) => ({ ...v, [key]: e.target.value }))

  const field = (key: Exclude<Parts, 'region'>, required: boolean, hint?: string) => {
    const id = `acc-addr-${key}`
    const error = errors[key]
    return (
      <div className={key === 'notes' ? 'plt-field plt-field--wide' : 'plt-field'}>
        <label htmlFor={id} className="plt-field__label">
          {copy[key]}
          {required ? (
            <span className="plt-field__mark" aria-hidden="true">
              {' '}
              *
            </span>
          ) : (
            <span className="plt-field__optional"> ({copy.optional})</span>
          )}
        </label>
        <input
          id={id}
          className="plt-input"
          value={values[key]}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          onChange={set(key)}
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

  return (
    <form className="plt-account__card plt-account__form" noValidate onSubmit={submit}>
      <h2 className="plt-order__h2">{title}</h2>
      {field('label', false, copy.labelHint)}
      {zones ? (
        <div className="plt-field">
          <label htmlFor="acc-addr-region" className="plt-field__label">
            {copy.region}
            <span className="plt-field__mark" aria-hidden="true">
              {' '}
              *
            </span>
          </label>
          <select
            id="acc-addr-region"
            className="plt-input plt-select"
            value={values.region}
            aria-invalid={errors.region ? true : undefined}
            aria-describedby={errors.region ? 'acc-addr-region-error' : undefined}
            onChange={set('region')}
          >
            <option value="">{copy.choose}</option>
            {zones.map((r) => (
              <option key={r.code} value={r.code} disabled={r.served === 'not_served'}>
                {r.name_text}
              </option>
            ))}
          </select>
          {errors.region ? (
            <p id="acc-addr-region-error" className="plt-field-error">
              {errors.region}
            </p>
          ) : null}
        </div>
      ) : null}
      {field('city', true)}
      {field('area', false)}
      {field('street', true)}
      {field('building', false)}
      {field('notes', false)}
      {alert ? (
        <p role="alert" className="plt-alert">
          {alert}
        </p>
      ) : null}
      <div className="plt-account__actions">
        <button type="submit" className="plt-button" disabled={busy}>
          {copy.save}
        </button>
        <button type="button" className="plt-link" onClick={onCancel}>
          {copy.cancel}
        </button>
      </div>
    </form>
  )
}
