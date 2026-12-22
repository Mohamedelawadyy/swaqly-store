import { isServices, localizedHref, pickText, resolveSections, type Category, type StorefrontRender, type TemplateProps } from '@/core'
import manifest from '../manifest.json'
import { Crumbs, SubCategories } from '../catalog/crumbs'
import { catalogCopy } from '../catalog/copy'
import { Listing } from '../catalog/listing'
import { sections } from '../sections'
import { Container } from '../ui/container'
import { NotFoundTemplate } from './not-found'

/** The section types this theme lets a merchant put on a page type (manifest.json). */
export function allowedSections(type: StorefrontRender['type']): Set<string> {
  return new Set(manifest.sections.filter((s) => (s.templates as string[]).includes(type)).map((s) => s.type))
}

/**
 * A category (spec §8): crumbs, its name and count, its children as chips, the merchant's sections, then the fixed
 * listing. Without a category entity or a listing, the not-found page.
 */
export function CategoryTemplate(props: TemplateProps) {
  const { render, store, locale, listing, browser, categories = [] } = props
  const entity = render.entity
  if (!entity || entity.type !== 'category' || !listing) return <NotFoundTemplate {...props} />
  const category = entity as unknown as Category
  const t = catalogCopy[locale]
  const name = pickText(category.name, locale) ?? category.name_text
  const allowed = allowedSections('category')
  const resolved = resolveSections({ key: render.theme.key, sections }, render.document).filter(({ section }) => allowed.has(section.type))

  return (
    <>
      <Container>
        <Crumbs category={category} categories={categories} locale={locale} />
        <header className="nsm:flex nsm:flex-col nsm:gap-4 nsm:py-6">
          <div>
            <h1 className="nsm:text-3xl nsm:font-bold nsm:md:text-4xl">{name}</h1>
            {listing.failed ? null : <p className="nsm:mt-1 nsm:text-muted">{t.count(listing.meta.total)}</p>}
          </div>
          <SubCategories category={category} categories={categories} locale={locale} />
        </header>
      </Container>
      {resolved.map(({ section, Component }) => (
        <Component key={section.id} section={section} data={render.data} media={render.data.media} store={store} locale={locale} entity={render.entity} />
      ))}
      <Container>
        <Listing
          listing={listing}
          base={localizedHref(locale, render.path)}
          locale={locale}
          reviews={store.reviews?.enabled !== false}
          quickAdd={!isServices(store)}
          searching={false}
          categories={categories}
          categorySlug={category.slug}
          browser={browser}
          emptyText={t.emptyCategory}
        />
      </Container>
    </>
  )
}
