import { localizedHref, pickText, type Bilingual, type Category, type SectionProps } from '@/core'
import { copy } from '../copy'
import { Container } from '../ui/container'
import { Media } from '../ui/media'
import { SectionHeader } from '../ui/section-header'

type Settings = { limit?: number; title?: Bilingual }

export function CategoryListV1({ section, data, locale }: SectionProps<Settings>) {
  const ids = data.sections[section.id]?.categories ?? []
  const limit = Math.max(1, Math.min(24, section.settings.limit ?? 6))
  const categories = ids
    .map((id) => data.categories[id])
    .filter((c): c is Category => Boolean(c))
    .slice(0, limit)
  if (categories.length === 0) return null
  const title = pickText(section.settings.title, locale) ?? copy[locale].categories
  const headingId = `${section.id}-title`

  return (
    <section aria-labelledby={headingId} className="nsm:py-8 nsm:md:py-10">
      <Container>
        <SectionHeader id={headingId} title={title} />
        <ul className="nsm:grid nsm:grid-cols-2 nsm:gap-4 nsm:md:grid-cols-4 nsm:lg:grid-cols-6">
          {categories.map((category) => {
            const name = pickText(category.name, locale) ?? category.name_text
            return (
              <li key={category.id}>
                <a
                  href={localizedHref(locale, `/categories/${category.slug}`)}
                  className="nsm:group nsm:flex nsm:h-full nsm:flex-col nsm:gap-3 nsm:rounded-theme-l nsm:border nsm:border-line/60 nsm:bg-surface nsm:p-2 nsm:pb-3 nsm:shadow-soft nsm:transition nsm:duration-300 nsm:hover:border-primary/40 nsm:hover:shadow-lift nsm:motion-safe:hover:-translate-y-1"
                >
                  <Media src={category.image_url} alt="" ratio="1/1" sizes="(min-width: 52rem) 16vw, 50vw" className="nsm:rounded-theme nsm:[&_img]:transition-transform nsm:[&_img]:duration-500 nsm:motion-safe:group-hover:[&_img]:scale-105" />
                  <span className="nsm:flex nsm:items-center nsm:justify-between nsm:gap-2 nsm:px-1.5 nsm:font-bold">
                    {name}
                    <span aria-hidden="true" className="nsm:grid nsm:size-7 nsm:shrink-0 nsm:place-items-center nsm:rounded-full nsm:bg-soft nsm:text-primary nsm:transition nsm:group-hover:bg-brand nsm:group-hover:text-on-primary nsm:rtl:-scale-x-100">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                    </span>
                  </span>
                </a>
              </li>
            )
          })}
        </ul>
      </Container>
    </section>
  )
}
