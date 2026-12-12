import { localizedHref, pickText, type Bilingual, type SectionProps } from '@souqly/core'
import { copy } from '../copy'
import { Button } from '../ui/button'
import { Container } from '../ui/container'

type Settings = { title?: Bilingual; text?: Bilingual }

/**
 * The backend takes marketing consent at sign-up and checkout only (no separate subscribe endpoint), so this section
 * invites the shopper to their account rather than showing a form that would do nothing.
 */
export function NewsletterV1({ section, store, locale }: SectionProps<Settings>) {
  const newsletter = (store as { newsletter?: { state?: string; consent_text?: Bilingual } }).newsletter
  if (newsletter?.state !== 'on') return null
  const title = pickText(section.settings.title, locale)
  if (!title) return null
  const text = pickText(section.settings.text, locale) ?? pickText(newsletter.consent_text, locale)
  const headingId = `${section.id}-title`

  return (
    <section aria-labelledby={headingId} className="nsm:py-10 nsm:md:py-14">
      <Container>
        <div className="nsm:flex nsm:flex-wrap nsm:items-center nsm:justify-between nsm:gap-6 nsm:rounded-theme-l nsm:border nsm:border-line nsm:bg-surface nsm:p-8 nsm:md:p-10">
          <div className="nsm:max-w-xl nsm:flex-1">
            <h2 id={headingId} className="nsm:text-2xl nsm:font-bold">
              {title}
            </h2>
            {text ? <p className="nsm:mt-2 nsm:text-muted">{text}</p> : null}
          </div>
          <Button href={localizedHref(locale, '/account?signup=1')} size="lg">
            {copy[locale].subscribe}
          </Button>
        </div>
      </Container>
    </section>
  )
}
