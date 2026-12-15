import { pickText, type MediaRef, type SectionProps } from '@/core'
import { ButtonBlock } from '../blocks/button'
import { HeadingBlock } from '../blocks/heading'
import { Container } from '../ui/container'
import { Media } from '../ui/media'
import { cn } from '../ui/cn'

type Settings = { image?: MediaRef | null; height?: 'small' | 'medium' | 'large' }

const minHeight = { small: 'nsm:md:min-h-80', medium: 'nsm:md:min-h-[26rem]', large: 'nsm:md:min-h-[32rem]' }

export function HeroV1({ section, data, media, locale, entity }: SectionProps<Settings>) {
  const image = section.settings.image ? media[section.settings.image.mediaId] : undefined
  const imageUrl = image && image.url ? image.url : null
  const height = minHeight[section.settings.height ?? 'large'] ?? minHeight.large
  const blocks = section.blocks.filter((b) => !b.disabled)
  const firstHeading = blocks.find((b) => b.type === 'heading')?.id
  const firstButton = blocks.find((b) => b.type === 'button')?.id

  const content = blocks.map((block) => {
    const s = block.settings as Record<string, any>
    if (block.type === 'heading') {
      // A page about something (a category) has its own h1 above: the hero's first heading is then an h2.
      return <HeadingBlock key={block.id} text={s.text} locale={locale} level={block.id === firstHeading ? (entity ? 'title' : 1) : 2} />
    }
    if (block.type === 'button') {
      return <ButtonBlock key={block.id} label={s.label} link={s.link} data={data} locale={locale} primary={block.id === firstButton} />
    }
    return null
  })

  return (
    <section data-section="hero" className="nsm:pt-6 nsm:pb-6 nsm:md:pt-10">
      <Container>
        <div
          className={cn(
            'nsm:relative nsm:isolate nsm:grid nsm:items-stretch nsm:gap-8 nsm:overflow-hidden nsm:rounded-theme-l nsm:border nsm:border-line/60 nsm:bg-brand-soft nsm:shadow-card',
            imageUrl ? 'nsm:p-4 nsm:md:grid-cols-[1.05fr_1fr] nsm:md:p-6 nsm:md:ps-12' : 'nsm:px-6 nsm:py-14 nsm:md:px-14',
            height,
          )}
        >
          {/* Two blurred glows in the brand colours, behind the content: decoration only. */}
          <div aria-hidden="true" className="nsm:pointer-events-none nsm:absolute nsm:-end-24 nsm:-top-24 nsm:-z-10 nsm:size-80 nsm:rounded-full nsm:bg-primary/25 nsm:blur-3xl" />
          <div aria-hidden="true" className="nsm:pointer-events-none nsm:absolute nsm:-bottom-28 nsm:-start-20 nsm:-z-10 nsm:size-72 nsm:rounded-full nsm:bg-accent/25 nsm:blur-3xl" />
          <div className="nsm:flex nsm:flex-col nsm:items-start nsm:justify-center nsm:gap-5 nsm:py-4 nsm:md:py-8">
            {content}
          </div>
          {imageUrl ? (
            <Media src={imageUrl} alt={pickText(image?.alt, locale) ?? ''} ratio="4/5" priority sizes="(min-width: 52rem) 50vw, 100vw" className="nsm:rounded-theme-l nsm:shadow-lift nsm:ring-1 nsm:ring-black/5 nsm:md:aspect-auto nsm:md:h-full" />
          ) : null}
        </div>
      </Container>
    </section>
  )
}
