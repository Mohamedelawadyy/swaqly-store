import Image from 'next/image'
import { cn } from './cn'

type Ratio = '4/5' | '1/1' | '16/9'

const ratioClass: Record<Ratio, string> = {
  '4/5': 'nsm:aspect-[4/5]',
  '1/1': 'nsm:aspect-square',
  '16/9': 'nsm:aspect-video',
}

interface MediaProps {
  src: string | null | undefined
  alt: string
  ratio: Ratio
  sizes: string
  priority?: boolean
  className?: string
}

/**
 * Only hosts the app lets the image optimizer fetch (NEXT_PUBLIC_IMAGE_HOSTS, set by next.config from the API host and
 * IMAGE_HOSTS) go through it; a picture anywhere else (the backend accepts any https link) loads as is instead of breaking.
 */
function optimizable(src: string): boolean {
  if (src.startsWith('/')) return true
  const allowed = (process.env.NEXT_PUBLIC_IMAGE_HOSTS ?? '').split(',').map((h) => h.trim()).filter(Boolean)
  try {
    return allowed.includes(new URL(src).hostname)
  } catch {
    return false
  }
}

/** A picture in a box of fixed proportions (no layout shift); a quiet placeholder when there is none. */
export function Media({ src, alt, ratio, sizes, priority, className }: MediaProps) {
  const box = cn('nsm:relative nsm:overflow-hidden nsm:bg-soft', ratioClass[ratio], className)
  if (!src) {
    return (
      <div className={cn(box, 'nsm:grid nsm:place-items-center nsm:text-primary')} data-media-placeholder="">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="9" cy="10" r="2" />
          <path d="m21 16-5-5-8 8" />
        </svg>
      </div>
    )
  }
  return (
    <div className={box}>
      <Image src={src} alt={alt} fill sizes={sizes} priority={priority} unoptimized={!optimizable(src)} className="nsm:object-cover" />
    </div>
  )
}
