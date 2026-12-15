import { pickText, type TextValue, type Locale } from '@/core'

/**
 * The first heading of a hero is the page's h1 (or, on a page with its own h1 such as a category, a big h2); later
 * ones are supporting lines.
 */
export function HeadingBlock({ text, locale, level }: { text: TextValue; locale: Locale; level: 1 | 'title' | 2 }) {
  const value = pickText(text, locale)
  if (!value) return null
  if (level === 1) return <h1 className="nsm:text-4xl nsm:font-bold nsm:leading-[1.15] nsm:tracking-tight nsm:text-balance nsm:md:text-6xl">{value}</h1>
  if (level === 'title') return <h2 className="nsm:text-3xl nsm:font-bold nsm:leading-[1.2] nsm:tracking-tight nsm:text-balance nsm:md:text-5xl">{value}</h2>
  return <p className="nsm:max-w-xl nsm:text-lg nsm:text-muted">{value}</p>
}
