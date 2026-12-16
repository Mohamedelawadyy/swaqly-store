import { pickText, resolveSections, type TemplateProps } from '@/core'
import { sanitizeRichText } from '@/core/shared/rich-text'
import { Trail } from '../catalog/crumbs'
import { sections } from '../sections'
import { Container } from '../ui/container'
import { RichText } from '../ui/rich-text'
import { allowedSections } from './category'
import { NotFoundTemplate } from './not-found'

/**
 * A free page (about us, policies; spec 2026-12-16 §3): crumbs, the title as the h1, the merchant's text cleaned on the
 * server, then the sections the theme allows on a page. Without a page entity, the not-found page.
 */
export function PageTemplate(props: TemplateProps) {
  const { render, store, locale } = props
  const entity = render.entity
  if (!entity || entity.type !== 'page') return <NotFoundTemplate {...props} />
  const title = pickText(entity.title, locale) ?? entity.slug
  const body = pickText(entity.body, locale)
  const allowed = allowedSections('page')
  const resolved = resolveSections({ key: render.theme.key, sections }, render.document).filter(({ section }) => allowed.has(section.type))

  return (
    <>
      <Container>
        <Trail current={title} locale={locale} />
        <article className="nsm:mx-auto nsm:flex nsm:max-w-3xl nsm:flex-col nsm:gap-6 nsm:py-8 nsm:md:py-12">
          <h1 className="nsm:text-3xl nsm:font-bold nsm:md:text-4xl">{title}</h1>
          {body ? (
            <div className="nsm:text-lg nsm:[&_h2]:mt-4 nsm:[&_h2]:text-2xl nsm:[&_h2]:font-bold nsm:[&_h3]:mt-2 nsm:[&_h3]:text-xl nsm:[&_h3]:font-bold">
              <RichText sanitizedHtml={sanitizeRichText(body, locale)} />
            </div>
          ) : null}
        </article>
      </Container>
      {resolved.map(({ section, Component }) => (
        <Component key={section.id} section={section} data={render.data} media={render.data.media} store={store} locale={locale} entity={render.entity} />
      ))}
    </>
  )
}
