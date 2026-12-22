'use client'

import type { FieldId, FormField } from './form-model'

/** The input's DOM id: also how the page focuses the first field with an error. */
export const fieldDomId = (id: FieldId) => `plt-f-${id.replace(/[^a-z0-9_-]/gi, '-')}`

/** Dialing codes for the stores' countries; unknown countries show no prefix. */
const DIAL: Record<string, string> = { EG: '+20', SA: '+966', AE: '+971', KW: '+965', QA: '+974', BH: '+973', OM: '+968', JO: '+962' }
export const dialCode = (country: string) => DIAL[country.toUpperCase()] ?? null

type Props = {
  field: FormField
  value: string | boolean | undefined
  error: string | undefined
  country: string
  words: { optional: string; choose: string }
  onChange: (id: FieldId, value: string | boolean) => void
}

export function Field({ field, value, error, country, words, onChange }: Props) {
  const id = fieldDomId(field.id)
  const errorId = `${id}-error`
  const common = {
    id,
    name: field.id,
    required: field.required,
    'aria-required': field.required || undefined,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? errorId : undefined,
    autoComplete: field.autoComplete,
    maxLength: field.maxLength,
  }
  const message = error ? (
    <p id={errorId} className="plt-field-error">
      {error}
    </p>
  ) : null

  if (field.input === 'checkbox') {
    return (
      <div className="plt-field plt-field--check">
        <label className="plt-check">
          <input {...common} type="checkbox" checked={value === true} onChange={(e) => onChange(field.id, e.target.checked)} />
          <span>{field.label}</span>
        </label>
        {message}
      </div>
    )
  }

  const text = typeof value === 'string' ? value : ''
  const set = (e: { target: { value: string } }) => onChange(field.id, e.target.value)
  const label = (
    <label htmlFor={id} className="plt-field__label">
      {field.label}
      {field.required ? (
        <span className="plt-field__mark" aria-hidden="true">
          {' '}
          *
        </span>
      ) : (
        <span className="plt-field__optional"> ({words.optional})</span>
      )}
    </label>
  )

  let control: React.ReactNode
  if (field.input === 'textarea') {
    control = <textarea {...common} className="plt-input plt-textarea" rows={3} value={text} onChange={set} />
  } else if (field.input === 'select') {
    control = (
      <select {...common} className="plt-input plt-select" value={text} onChange={set}>
        <option value="">{words.choose}</option>
        {(field.options ?? []).map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
    )
  } else if (field.input === 'tel') {
    const dial = dialCode(country)
    control = (
      <div className="plt-phone" dir="ltr">
        {dial ? (
          <span className="plt-phone__code" aria-hidden="true">
            {dial}
          </span>
        ) : null}
        <input {...common} className="plt-input" type="tel" inputMode="tel" dir="ltr" value={text} onChange={set} />
      </div>
    )
  } else {
    control = (
      <input
        {...common}
        className="plt-input"
        type={field.input}
        dir={field.input === 'email' || field.input === 'number' ? 'ltr' : undefined}
        value={text}
        onChange={set}
      />
    )
  }

  return (
    <div className={field.input === 'textarea' ? 'plt-field plt-field--wide' : 'plt-field'}>
      {label}
      {control}
      {message}
    </div>
  )
}
