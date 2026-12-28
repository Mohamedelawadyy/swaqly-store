import { isProductEntity, resolveSections, type ProductEntity, type StorefrontRender, type TemplateProps } from '@/core'
import { sections } from '../sections'
import { ReviewsBlock } from '../ui/reviews-summary'
import { NotFoundTemplate } from './not-found'

/** A product page: its sections in order, each given the product, and the reviews after productMain. Without a product entity, the not-found page. */
export function ProductTemplate(props: TemplateProps) {
  const { render, store, locale, browser } = props
  const entity: StorefrontRender['entity'] | ProductEntity = render.entity
  if (!isProductEntity(entity)) return <NotFoundTemplate {...props} />
  const resolved = resolveSections({ key: render.theme.key, sections }, render.document)
  // The reviews block is not a section the merchant places yet (the manifest has no such type): it follows productMain.
  const reviews = <ReviewsBlock key="nsm-reviews" product={entity} store={store} locale={locale} browser={browser} />
  const at = resolved.findIndex(({ section }) => section.type === 'productMain')
  return (
    <>
      {resolved.map(({ section, Component }, i) => [
        <Component key={section.id} section={section} data={render.data} media={render.data.media} store={store} locale={locale} entity={entity} browser={browser} />,
        i === at ? reviews : null,
      ])}
      {at === -1 ? reviews : null}
    </>
  )
}
