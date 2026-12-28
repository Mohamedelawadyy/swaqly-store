import {
  isFiltered,
  isProductEntity,
  localizedHref,
  pickText,
  type CatalogQuery,
  type Locale,
  type ProductEntity,
  type PublicStore,
  type StorefrontRender,
  type StorefrontTheme,
} from '@/core'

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
  // Buyable now, as the store says. A product with questions stays InStock: the merchant sells it, and only the cart
  // cannot carry the answers yet.
  const buyable = product.in_stock && product.purchasable && product.purchase_block === 'none'
  const availability = `https://schema.org/${buyable ? 'InStock' : 'OutOfStock'}`
  const offers =
    low === high
      ? { '@type': 'Offer', price: pounds(low), priceCurrency: currency, availability, url }
      : {
          '@type': 'AggregateOffer',
          lowPrice: pounds(low),
          highPrice: pounds(high),
          priceCurrency: currency,
          availability,
          url,
        }
  const rating =
    product.rating_status === 'enabled' && product.rating && product.rating.count > 0 ? product.rating : null
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: product.images.length > 0 ? product.images : undefined,
    description: product.description_text ?? undefined,
    brand: product.brand?.name ? { '@type': 'Brand', name: product.brand.name } : undefined,
    offers,
    aggregateRating: rating
      ? { '@type': 'AggregateRating', ratingValue: rating.average, reviewCount: rating.count }
      : undefined,
  }
  return JSON.stringify(ld).replaceAll('<', '\\u003c')
}

const searchTitles = {
  ar: { q: (q: string) => `نتايج البحث عن «${q}»`, all: 'كل المنتجات' },
  en: { q: (q: string) => `Search results for “${q}”`, all: 'All products' },
}

/**
 * The page's <title> and meta description: a product's or free page's own SEO text (else its name or title); a
 * category's name; the search words (or "all products"); else the store's name.
 */
export function pageMeta(
  render: StorefrontRender,
  storeName: string,
  locale: Locale,
  query?: CatalogQuery | null,
): { title: string; description: string | null } {
  // Widened first: curated's product member of entity is never (see live-extensions), so narrowing it gives never.
  const entity: StorefrontRender['entity'] | ProductEntity = render.entity
  if (render.type === 'search') {
    const t = searchTitles[locale]
    return { title: `${query?.q ? t.q(query.q) : t.all} | ${storeName}`, description: null }
  }
  if (render.type === 'category' && entity && entity.type === 'category') {
    const name = pickText(entity.name, locale) ?? entity.name_text
    return { title: `${name} | ${storeName}`, description: null }
  }
  if (render.type === 'page' && entity && entity.type === 'page') {
    // This language first (its SEO title, then its title), then the other language's, like a product.
    const title =
      entity.seo.title[locale]?.trim() ||
      entity.title[locale]?.trim() ||
      pickText(entity.seo.title, locale) ||
      pickText(entity.title, locale) ||
      entity.slug
    return { title: `${title} | ${storeName}`, description: entity.seo.description[locale]?.trim() || null }
  }
  if (!isProductEntity(entity)) return { title: storeName, description: null }
  const title = entity.seo?.title?.[locale]?.trim() || entity.name
  const description = entity.seo?.description?.[locale]?.trim() || null
  return { title: `${title} | ${storeName}`, description }
}

/**
 * Search engines and the catalogue (spec §9): a clean category is indexed under its own address; with filters, sort,
 * page or rating it is not, and points at the clean one; search is never indexed. A free page is indexed under its own
 * address. Other pages: left alone.
 */
export function catalogRobots(
  render: StorefrontRender,
  query: CatalogQuery | null,
  origin: string,
  locale: Locale,
): { noindex: boolean; canonical: string | null } {
  if (render.type === 'search') return { noindex: true, canonical: null }
  if (render.type === 'page') return { noindex: false, canonical: origin + localizedHref(locale, render.path) }
  if (render.type !== 'category') return { noindex: false, canonical: null }
  return { noindex: query ? isFiltered(query) : false, canonical: origin + localizedHref(locale, render.path) }
}

export interface MetaTag {
  /** Open Graph tags use property=; X (Twitter) cards use name=. */
  property?: string
  name?: string
  content: string
}

/**
 * What a shared link shows (WhatsApp, Facebook, X): the page's own title and description, its address, and a picture —
 * the product's first image, else the logo the theme shows, else the store's logo, else none (and a small card).
 */
export function openGraph(args: {
  render: StorefrontRender
  store: PublicStore
  theme: StorefrontTheme
  locale: Locale
  url: string
  title: string
  description: string | null
}): MetaTag[] {
  const { render, store, theme, locale, url, title, description } = args
  const entity: StorefrontRender['entity'] | ProductEntity = render.entity
  const product = isProductEntity(entity) ? entity : null
  const image = product?.images[0] || theme.brand?.logo?.url || store.branding?.logo_url || null
  const tags: MetaTag[] = [
    { property: 'og:type', content: product ? 'product' : 'website' },
    { property: 'og:title', content: title },
  ]
  if (description) tags.push({ property: 'og:description', content: description })
  tags.push(
    { property: 'og:url', content: url },
    { property: 'og:site_name', content: store.name },
    { property: 'og:locale', content: `${locale}_${store.country}` },
  )
  if (image) tags.push({ property: 'og:image', content: image })
  tags.push({ name: 'twitter:card', content: image ? 'summary_large_image' : 'summary' })
  return tags
}
