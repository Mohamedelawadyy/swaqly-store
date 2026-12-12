import { useId, type InputHTMLAttributes } from 'react'
import { cn } from './cn'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  /** Hide the label visually; screen readers still read it. */
  hideLabel?: boolean
}

export function Input({ label, hideLabel, className, id, ...rest }: InputProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  return (
    <div className={cn('nsm:flex nsm:flex-col nsm:gap-1.5', className)}>
      <label htmlFor={inputId} className={hideLabel ? 'nsm:sr-only' : 'nsm:text-sm nsm:font-medium'}>
        {label}
      </label>
      <input
        id={inputId}
        className="nsm:min-h-12 nsm:w-full nsm:rounded-theme nsm:border nsm:border-line nsm:bg-bg nsm:px-4 nsm:text-ink nsm:placeholder:text-muted"
        {...rest}
      />
    </div>
  )
}
