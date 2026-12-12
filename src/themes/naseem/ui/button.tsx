import type { ReactNode } from 'react'
import { cn } from './cn'

type Variant = 'solid' | 'outline' | 'accent'
type Size = 'md' | 'lg'

const variants: Record<Variant, string> = {
  solid: 'nsm:bg-primary nsm:text-on-primary nsm:hover:brightness-110',
  outline: 'nsm:border-[1.5px] nsm:border-ink nsm:text-ink nsm:hover:bg-soft',
  accent: 'nsm:bg-accent nsm:text-on-accent nsm:hover:brightness-105',
}
const sizes: Record<Size, string> = {
  md: 'nsm:min-h-11 nsm:px-5 nsm:text-[15px]',
  lg: 'nsm:min-h-12 nsm:px-7 nsm:text-base',
}

interface ButtonProps {
  href?: string
  variant?: Variant
  size?: Size
  type?: 'button' | 'submit'
  className?: string
  children: ReactNode
}

/** A link when it goes somewhere, a real <button> otherwise. Never under 44px tall. */
export function Button({ href, variant = 'solid', size = 'md', type = 'button', className, children }: ButtonProps) {
  const classes = cn(
    'nsm:inline-flex nsm:items-center nsm:justify-center nsm:gap-2 nsm:rounded-theme nsm:font-bold nsm:transition',
    variants[variant],
    sizes[size],
    className,
  )
  if (href) {
    return (
      <a href={href} className={classes}>
        {children}
      </a>
    )
  }
  return (
    <button type={type} className={classes}>
      {children}
    </button>
  )
}
