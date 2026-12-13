import type { ReactNode } from 'react'
import { cn } from './cn'

type Variant = 'solid' | 'outline' | 'accent' | 'inverse'
type Size = 'md' | 'lg'

const variants: Record<Variant, string> = {
  solid: 'nsm:bg-brand nsm:text-on-primary nsm:shadow-brand nsm:hover:brightness-110',
  outline: 'nsm:border nsm:border-line nsm:bg-surface/80 nsm:text-ink nsm:shadow-soft nsm:backdrop-blur nsm:hover:border-primary nsm:hover:text-primary',
  accent: 'nsm:bg-accent nsm:text-on-accent nsm:shadow-soft nsm:hover:brightness-105',
  /** For a gradient panel: the surface colour, so it stands out from the brand fill around it. */
  inverse: 'nsm:bg-surface nsm:text-ink nsm:shadow-card nsm:hover:shadow-lift',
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
    'nsm:inline-flex nsm:items-center nsm:justify-center nsm:gap-2 nsm:rounded-theme nsm:font-bold nsm:transition nsm:duration-200 nsm:motion-safe:hover:-translate-y-0.5 nsm:active:translate-y-0',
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
