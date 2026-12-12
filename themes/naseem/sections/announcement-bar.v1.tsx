import { linkHref, pickText, type Bilingual, type SectionProps, type ThemeLinkValue } from '@souqly/core'

type Settings = { text?: Bilingual; link?: ThemeLinkValue | null }

export function AnnouncementBarV1({ section, data, locale }: SectionProps<Settings>) {
  const text = pickText(section.settings.text, locale)
  if (!text) return null
  const href = linkHref(section.settings.link ?? null, data, locale)
  return (
    <div className="nsm:bg-primary nsm:px-4 nsm:py-2.5 nsm:text-center nsm:text-sm nsm:text-on-primary">
      {href ? (
        <a href={href} className="nsm:underline nsm:underline-offset-4">
          {text}
        </a>
      ) : (
        text
      )}
    </div>
  )
}
