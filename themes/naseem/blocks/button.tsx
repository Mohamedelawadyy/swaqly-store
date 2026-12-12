import { linkHref, localizedHref, pickText, type Bilingual, type Locale, type StorefrontRenderData, type ThemeLinkValue } from '@souqly/core'
import { Button } from '../ui/button'

interface Props {
  label: Bilingual | null | undefined
  link: ThemeLinkValue | null | undefined
  data: StorefrontRenderData
  locale: Locale
  primary: boolean
}

/**
 * A button with no link set ("none") goes to the whole catalogue: the default template's "Shop now" means that.
 * A button pointing at something no longer available is not drawn: no empty href, no dead control.
 */
export function ButtonBlock({ label, link, data, locale, primary }: Props) {
  const text = pickText(label, locale)
  const href = !link || link.type === 'none' ? localizedHref(locale, '/search') : linkHref(link, data, locale)
  if (!text || !href) return null
  return (
    <Button href={href} variant={primary ? 'solid' : 'outline'} size="lg">
      {text}
    </Button>
  )
}
