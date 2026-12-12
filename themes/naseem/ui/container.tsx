import type { ReactNode } from 'react'
import { cn } from './cn'

export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('nsm:mx-auto nsm:w-full nsm:max-w-shop nsm:px-5 nsm:md:px-10', className)}>{children}</div>
}
