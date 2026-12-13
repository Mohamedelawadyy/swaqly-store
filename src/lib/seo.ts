import { isProductEntity, type Locale, type ProductEntity, type StorefrontRender } from '@/core'

const pounds = (minor: number) => (minor / 100).toFixed(2)

/**
 * schema.org Product for a product page, as text for <script type="application/ld+json">. Every "<" is written as
 * <, so nothing in the merchant's text can close the script tag.
 */
export function productJsonLd(product: ProductEntity, url: string): string {
  const prices = product.variants.length > 0 ? product.variants.map((v) => v.price_amount) : [product.price.amount]
  const low = Math.min(...prices)
  const high = Math.max(...prices)
  const currency = product.price.currency
  const availability = `https://schema.org/${product.in_stock ? 'InStock' : 'OutOfStock'}`
  const offers =
    low === high
      ? { '@type': 'Offer', price: pounds(low), priceCurrency: currency, availability, url }
      : { '@type': 'AggregateOffer', lowPrice: pounds(low), highPrice: pounds(high), priceCurrency: currency, availability, url }
  const rating = product.rating_status === 'enabled' && product.rating && product.rating.count > 0 ? product.rating : null
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: product.images.length > 0 ? product.images : undefined,
    description: product.description_text ?? undefined,
    brand: product.brand ? { '@type': 'Brand', name: product.brand } : undefined,
    offers,
    aggregateRating: rating ? { '@type': 'AggregateRating', ratingValue: rating.average, reviewCount: rating.count } : undefined,
  }
  return JSON.stringify(ld).replaceAll('<', '\\u003c')
}

/** The page's <title> and meta description: a product's own SEO text, else the store's name. */
export function pageMeta(render: StorefrontRender, storeName: string, locale: Locale): { title: string; description: string | null } {
  // Widened first: curated's product member of entity is never (see live-extensions), so narrowing it gives never.
  const product: StorefrontRender['entity'] | ProductEntity = render.entity
  if (!isProductEntity(product)) return { title: storeName, description: null }
  const title = product.seo.title[locale]?.trim() || product.name
  const description = product.seo.description[locale]?.trim() || null
  return { title: `${title} | ${storeName}`, description }
}
