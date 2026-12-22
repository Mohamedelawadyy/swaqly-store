import { isServices, localizedHref, resolveSections, type TemplateProps } from '@/core'
import { catalogCopy } from '../catalog/copy'
import { Listing } from '../catalog/listing'
import { sections } from '../sections'
import { Container } from '../ui/container'
import { allowedSections } from './category'
import { NotFoundTemplate } from './not-found'

/**
 * The search page (spec §8): its own search box (the way to search on a phone), then the listing. Without words it
 * lists every product. Merchant sections only if the manifest ever allows some on search (none today).
 */
export function SearchTemplate(props: TemplateProps) {
  const { render, store, locale, listing, browser, categories = [] } = props
  if (!listing) return <NotFoundTemplate {...props} />
  const t = catalogCopy[locale]
  const { q } = listing.query
  const allowed = allowedSections('search')
  const resolved = resolveSections({ key: render.theme.key, sections }, render.document).filter(({ section }) => allowed.has(section.type))

  return (
    <>
      <Container>
        <header className="nsm:flex nsm:flex-col nsm:gap-5 nsm:py-8">
          <div>
            <h1 className="nsm:text-3xl nsm:font-bold nsm:md:text-4xl">{q ? t.searchTitle(q) : t.allProducts}</h1>
            {listing.failed ? null : <p className="nsm:mt-1 nsm:text-muted">{t.count(listing.meta.total)}</p>}
          </div>
          <form role="search" aria-label={t.searchLabel} action={localizedHref(locale, '/search')} className="nsm:flex nsm:max-w-xl nsm:gap-2">
            <label className="nsm:flex-1">
              <span className="nsm:sr-only">{t.searchLabel}</span>
              <input
                type="search"
                name="q"
                defaultValue={q}
                placeholder={t.searchPlaceholder}
                maxLength={100}
                className="nsm:min-h-12 nsm:w-full nsm:rounded-full nsm:border nsm:border-line nsm:bg-surface nsm:px-5 nsm:text-ink nsm:shadow-soft nsm:placeholder:text-muted nsm:focus:border-primary nsm:focus:outline-none nsm:focus:ring-4 nsm:focus:ring-primary/15"
              />
            </label>
            <button type="submit" className="nsm:min-h-12 nsm:rounded-full nsm:bg-brand nsm:px-6 nsm:font-bold nsm:text-on-primary nsm:shadow-brand">
              {t.searchButton}
            </button>
          </form>
        </header>
      </Container>
      {resolved.map(({ section, Component }) => (
        <Component key={section.id} section={section} data={render.data} media={render.data.media} store={store} locale={locale} />
      ))}
      <Container>
        <Listing
          listing={listing}
          base={localizedHref(locale, '/search')}
          locale={locale}
          reviews={store.reviews?.enabled !== false}
          quickAdd={!isServices(store)}
          searching
          categories={categories}
          categorySlug={null}
          browser={browser}
          emptyText={t.emptyStore}
        />
      </Container>
    </>
  )
}
