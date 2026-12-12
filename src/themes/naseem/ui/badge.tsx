import type { ReactNode } from 'react'
import { cn } from './cn'

export function Badge({ tone = 'accent', className, children }: { tone?: 'accent' | 'soft'; className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        'nsm:inline-flex nsm:items-center nsm:rounded-full nsm:px-2.5 nsm:py-1 nsm:text-xs nsm:font-bold',
        tone === 'accent' ? 'nsm:bg-accent nsm:text-on-accent' : 'nsm:bg-soft-2 nsm:text-ink',
        className,
      )}
    >
      {children}
    </span>
  )
}
