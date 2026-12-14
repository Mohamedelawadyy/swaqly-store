import { pickText, type TextValue, type Locale } from '@/core'

/** The first heading of a hero is the page's h1; later ones are supporting lines. */
export function HeadingBlock({ text, locale, level }: { text: TextValue; locale: Locale; level: 1 | 2 }) {
  const value = pickText(text, locale)
  if (!value) return null
  if (level === 1) return <h1 className="nsm:text-4xl nsm:font-bold nsm:leading-[1.15] nsm:tracking-tight nsm:text-balance nsm:md:text-6xl">{value}</h1>
  return <p className="nsm:max-w-xl nsm:text-lg nsm:text-muted">{value}</p>
}
