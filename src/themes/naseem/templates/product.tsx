import { isProductEntity, resolveSections, type ProductEntity, type StorefrontRender, type TemplateProps } from '@/core'
import { sections } from '../sections'
import { NotFoundTemplate } from './not-found'

/** A product page: its sections in order, each given the product. Without a product entity, the not-found page. */
export function ProductTemplate(props: TemplateProps) {
  const { render, store, locale } = props
  const entity: StorefrontRender['entity'] | ProductEntity = render.entity
  if (!isProductEntity(entity)) return <NotFoundTemplate {...props} />
  const resolved = resolveSections({ key: render.theme.key, sections }, render.document)
  return (
    <>
      {resolved.map(({ section, Component }) => (
        <Component key={section.id} section={section} data={render.data} media={render.data.media} store={store} locale={locale} entity={entity} />
      ))}
    </>
  )
}
