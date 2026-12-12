import { localizedHref, pickText, type Bilingual, type Category, type SectionProps } from '@souqly/core'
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
                <a href={localizedHref(locale, `/categories/${category.slug}`)} className="nsm:group nsm:flex nsm:flex-col nsm:gap-3">
                  <Media src={category.image_url} alt="" ratio="1/1" sizes="(min-width: 52rem) 16vw, 50vw" className="nsm:rounded-theme-l nsm:transition-transform nsm:group-hover:-translate-y-1" />
                  <span className="nsm:font-medium">{name}</span>
                </a>
              </li>
            )
          })}
        </ul>
      </Container>
    </section>
  )
}
