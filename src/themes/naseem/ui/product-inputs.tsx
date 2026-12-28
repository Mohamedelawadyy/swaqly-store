import { formatMoney, type Locale } from '@/core'
import type { StorefrontInputField } from '@/core/contract/curated'
import { copy } from '../copy'
import { inputName } from './input-name'

const fieldClass =
  'nsm:h-11 nsm:w-full nsm:rounded-theme nsm:border nsm:border-line nsm:bg-bg nsm:px-3 nsm:transition nsm:focus:border-primary nsm:focus:ring-4 nsm:focus:ring-primary/15 nsm:focus:outline-none nsm:user-invalid:border-accent-text'

/**
 * The product's questions (input_fields, backend reply 2026-12-25 §1.1), drawn in the product form: text, a whole number,
 * or a choice. The browser checks what it can (required, length, range); the quote checks again.
 */
export function ProductInputs({ fields, currency, locale }: { fields: StorefrontInputField[]; currency: string; locale: Locale }) {
  if (fields.length === 0) return null
  const t = copy[locale]
  return (
    <fieldset className="nsm:flex nsm:flex-col nsm:gap-4">
      <legend className="nsm:sr-only">{t.inputsLegend}</legend>
      {fields.map((field) => {
        const id = `nsm-input-${field.key}`
        const label = field.label || field.key
        const extra = field.extra_price_amount > 0 ? t.inputExtra(formatMoney(field.extra_price_amount, currency, locale)) : null
        return (
          <div key={field.key} className="nsm:flex nsm:flex-col nsm:gap-1.5">
            <label htmlFor={id} className="nsm:flex nsm:flex-wrap nsm:items-baseline nsm:gap-x-2 nsm:text-sm nsm:font-bold">
              {label}
              {field.required ? null : <span className="nsm:font-normal nsm:text-muted">{t.inputOptional}</span>}
              {extra ? <span className="nsm:font-normal nsm:text-primary">{extra}</span> : null}
            </label>
            {field.kind === 'choice' ? (
              <select id={id} name={inputName(field.key)} required={field.required} defaultValue="" className={fieldClass}>
                <option value="" disabled={field.required}>
                  {field.required ? t.inputChoose : t.inputNone}
                </option>
                {field.choices.map((choice) => (
                  <option key={choice.value} value={choice.value}>
                    {choice.label}
                  </option>
                ))}
              </select>
            ) : field.kind === 'number' ? (
              <input
                id={id}
                name={inputName(field.key)}
                type="number"
                inputMode="numeric"
                step={1}
                min={field.min_value}
                max={field.max_value || undefined}
                required={field.required}
                className={fieldClass}
              />
            ) : (
              <input
                id={id}
                name={inputName(field.key)}
                type="text"
                maxLength={field.max_length || undefined}
                required={field.required}
                autoComplete="off"
                className={fieldClass}
              />
            )}
          </div>
        )
      })}
    </fieldset>
  )
}
