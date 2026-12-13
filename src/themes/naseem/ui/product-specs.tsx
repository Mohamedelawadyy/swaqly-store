import type { ProductEntity, PublicStore } from '@/core'

type Field = PublicStore['product_fields'][number]

/** A field's value as the shopper reads it: option labels for choices, yes/no for booleans, else the text. */
function display(field: Field, value: unknown, labels: { yes: string; no: string }): string | null {
  if (value === null || value === undefined || value === '') return null
  const option = (v: unknown) => field.options.find((o) => o.value === v)?.label_text ?? String(v)
  if (field.type === 'boolean') return value === true || value === 'true' ? labels.yes : labels.no
  if (Array.isArray(value)) return value.length > 0 ? value.map(option).join('، ') : null
  if (field.type === 'select' || field.type === 'multiselect') return option(value)
  return typeof value === 'object' ? null : String(value)
}

/** The store's product fields that this product has a value for, in the store's order. */
export function productSpecs(product: ProductEntity, fields: Field[], labels: { yes: string; no: string }): { label: string; value: string }[] {
  return fields.flatMap((field) => {
    const value = display(field, product.custom_fields[field.key], labels)
    return value === null ? [] : [{ label: field.label_text, value }]
  })
}

export function ProductSpecs({ specs }: { specs: { label: string; value: string }[] }) {
  return (
    <dl className="nsm:grid nsm:grid-cols-[auto_1fr] nsm:gap-x-6 nsm:gap-y-2 nsm:text-sm">
      {specs.map((s) => (
        <div key={s.label} className="nsm:contents">
          <dt className="nsm:text-muted">{s.label}</dt>
          <dd className="nsm:font-medium">{s.value}</dd>
        </div>
      ))}
    </dl>
  )
}
