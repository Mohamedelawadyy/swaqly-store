import type { OptionGroup } from '../rules/purchase'

interface OptionPickerProps {
  groups: OptionGroup[]
  names: Record<string, string>
  soldOut: string
}

/**
 * Plain radios, drawn on the server: choosing works before any JS loads. A sold-out value cannot be chosen; when only
 * one value of a group is in stock it is chosen already.
 */
export function OptionPicker({ groups, names, soldOut }: OptionPickerProps) {
  return (
    <>
      {groups.map((group) => {
        const inStock = group.values.filter((v) => v.inStock)
        return (
          <fieldset key={group.key} className="nsm:flex nsm:flex-col nsm:gap-2.5">
            <legend className="nsm:mb-2 nsm:text-sm nsm:font-bold">{names[group.key] ?? group.key}</legend>
            <div className="nsm:flex nsm:flex-wrap nsm:gap-2">
              {group.values.map((v) => (
                <label key={v.value} className="nsm:relative">
                  <input
                    type="radio"
                    name={group.key}
                    value={v.value}
                    disabled={!v.inStock}
                    defaultChecked={inStock.length === 1 && v.inStock}
                    aria-label={v.inStock ? undefined : `${v.value} — ${soldOut}`}
                    className="nsm:peer nsm:sr-only"
                  />
                  <span
                    className="nsm:grid nsm:min-h-11 nsm:min-w-11 nsm:cursor-pointer nsm:place-items-center nsm:rounded-theme nsm:border nsm:border-line nsm:bg-surface nsm:px-3 nsm:font-medium nsm:shadow-soft nsm:transition nsm:hover:border-primary nsm:peer-checked:border-transparent nsm:peer-checked:bg-brand nsm:peer-checked:text-on-primary nsm:peer-checked:shadow-brand nsm:peer-focus-visible:outline-2 nsm:peer-focus-visible:outline-offset-2 nsm:peer-focus-visible:outline-primary nsm:peer-disabled:cursor-not-allowed nsm:peer-disabled:text-muted nsm:peer-disabled:line-through"
                  >
                    {v.value}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )
      })}
    </>
  )
}
