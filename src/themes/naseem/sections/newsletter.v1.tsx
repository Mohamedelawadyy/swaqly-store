import { localizedHref, pickText, type Bilingual, type SectionProps } from '@/core'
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
        <div className="nsm:relative nsm:isolate nsm:flex nsm:flex-wrap nsm:items-center nsm:justify-between nsm:gap-6 nsm:overflow-hidden nsm:rounded-theme-l nsm:bg-brand nsm:p-8 nsm:text-on-primary nsm:shadow-lift nsm:md:p-12">
          {/* Soft rings in the corner: depth on the gradient, decoration only. */}
          <div aria-hidden="true" className="nsm:pointer-events-none nsm:absolute nsm:-end-16 nsm:-top-20 nsm:-z-10 nsm:size-64 nsm:rounded-full nsm:border-[40px] nsm:border-white/10" />
          <div aria-hidden="true" className="nsm:pointer-events-none nsm:absolute nsm:-bottom-24 nsm:end-40 nsm:-z-10 nsm:size-48 nsm:rounded-full nsm:bg-white/10 nsm:blur-2xl" />
          <div className="nsm:max-w-xl nsm:flex-1">
            <h2 id={headingId} className="nsm:text-2xl nsm:font-bold nsm:md:text-3xl">
              {title}
            </h2>
            {text ? <p className="nsm:mt-2">{text}</p> : null}
          </div>
          <Button href={localizedHref(locale, '/account?signup=1')} variant="inverse" size="lg">
            {copy[locale].subscribe}
          </Button>
        </div>
      </Container>
    </section>
  )
}
