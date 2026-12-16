import { describe, expect, it } from 'vitest'
import { parseCatalogQuery } from '@/core/modules/catalog'
import type { ProductEntity, StorefrontRender } from '@/core'
import fixture from '@/core/test/fixtures/render-product.demo.json'
import { aboutUs, pageRender, shipping } from '@/core/test/fixtures/pages'
import { catalogRobots, pageMeta, productJsonLd } from './seo'

const render = fixture as unknown as StorefrontRender
const shirt = render.entity as unknown as ProductEntity
const url = 'https://shop.test/products/white-cotton-shirt'
const ld = (p: ProductEntity) => JSON.parse(productJsonLd(p, url))

describe('productJsonLd', () => {
  it('price in pounds', () => {
    const offers = ld(shirt).offers
    expect(offers['@type']).toBe('Offer')
    expect(offers.price).toBe('450.00')
    expect(offers.priceCurrency).toBe('EGP')
    expect(offers.url).toBe(url)
  })

  it('in stock', () => expect(ld(shirt).offers.availability).toBe('https://schema.org/InStock'))

  it('sold out is OutOfStock', () =>
    expect(ld({ ...shirt, in_stock: false }).offers.availability).toBe('https://schema.org/OutOfStock'))

  it('no aggregateRating when count is 0, nor when ratings are off', () => {
    expect(ld(shirt).aggregateRating).toBeUndefined()
    expect(ld({ ...shirt, rating_status: 'disabled', rating: null }).aggregateRating).toBeUndefined()
  })

  it('aggregateRating when count > 0', () => {
    const rated = { ...shirt, rating: { average: 4.5, count: 2, breakdown: {} } } as unknown as ProductEntity
    expect(ld(rated).aggregateRating).toEqual({ '@type': 'AggregateRating', ratingValue: 4.5, reviewCount: 2 })
  })

  it('different variant prices make an AggregateOffer', () => {
    const variants = shirt.variants.map((v, i) => ({ ...v, price_amount: 45000 + i * 5000 }))
    const offers = ld({ ...shirt, variants }).offers
    expect(offers).toMatchObject({ '@type': 'AggregateOffer', lowPrice: '450.00', highPrice: '550.00', priceCurrency: 'EGP' })
  })

  it('name, images and brand', () => {
    const out = ld({ ...shirt, images: ['https://x.test/a.jpg'], brand: 'Nile' })
    expect(out).toMatchObject({ '@context': 'https://schema.org', '@type': 'Product', name: 'قميص قطن أبيض', image: ['https://x.test/a.jpg'] })
    expect(out.brand).toEqual({ '@type': 'Brand', name: 'Nile' })
    expect(ld(shirt).image).toBeUndefined()
    expect(ld(shirt).brand).toBeUndefined()
  })

  it('a name with </script> cannot close the tag', () => {
    const out = productJsonLd({ ...shirt, name: 'x</script><script>alert(1)</script>' }, url)
    expect(out).not.toContain('</script>')
    expect(out).not.toContain('<')
    expect(JSON.parse(out).name).toBe('x</script><script>alert(1)</script>')
  })
})

describe('pageMeta', () => {
  it('uses seo.title, then the name, with the store name', () => {
    expect(pageMeta(render, 'متجر النيل', 'ar')).toEqual({ title: 'قميص قطن أبيض | متجر النيل', description: 'وصف قميص قطن أبيض.' })
    expect(pageMeta(render, 'Nile', 'en').title).toBe('White cotton shirt | Nile')
    const noSeo = { ...render, entity: { ...shirt, seo: { title: { ar: '', en: '' }, description: { ar: '', en: '' } } } }
    expect(pageMeta(noSeo as unknown as StorefrontRender, 'Nile', 'ar')).toEqual({ title: 'قميص قطن أبيض | Nile', description: null })
  })

  it('a page that is not a product is the store name', () => {
    expect(pageMeta({ ...render, type: 'index', entity: null }, 'Nile', 'ar')).toEqual({ title: 'Nile', description: null })
  })
})

describe('catalogue pages', () => {
  const men = { id: 'c1', slug: 'men', name: { ar: 'رجالي', en: 'Men' }, name_text: 'رجالي' }
  const category = { ...render, type: 'category', path: '/categories/men', entity: { ...men, type: 'category' } } as unknown as StorefrontRender
  const search = { ...render, type: 'search', path: '/search', entity: null } as unknown as StorefrontRender
  const query = (params: Record<string, string | undefined>) => parseCatalogQuery(params, { reviews: true })

  it('titles', () => {
    expect(pageMeta(category, 'Nile', 'ar').title).toBe('رجالي | Nile')
    expect(pageMeta(category, 'Nile', 'en').title).toBe('Men | Nile')
    expect(pageMeta(search, 'Nile', 'ar', query({ q: 'قميص' })).title).toBe('نتايج البحث عن «قميص» | Nile')
    expect(pageMeta(search, 'Nile', 'en', query({ q: 'shirt' })).title).toBe('Search results for “shirt” | Nile')
    expect(pageMeta(search, 'Nile', 'ar', query({})).title).toBe('كل المنتجات | Nile')
    expect(pageMeta(search, 'Nile', 'en').title).toBe('All products | Nile')
  })

  it('a clean category is indexed with its own canonical', () => {
    expect(catalogRobots(category, query({}), 'https://shop.test', 'en')).toEqual({ noindex: false, canonical: 'https://shop.test/en/categories/men' })
  })

  it('a filtered, sorted or paged category points at the clean one and is not indexed', () => {
    for (const params of [{ 'f.material': 'cotton' }, { sort: 'price_asc' }, { page: '2' }, { rating: '4' }]) {
      expect(catalogRobots(category, query(params), 'https://shop.test', 'ar')).toEqual({ noindex: true, canonical: 'https://shop.test/categories/men' })
    }
  })

  it('search is never indexed; other pages are left alone', () => {
    expect(catalogRobots(search, query({}), 'https://shop.test', 'ar')).toEqual({ noindex: true, canonical: null })
    expect(catalogRobots(render, null, 'https://shop.test', 'ar')).toEqual({ noindex: false, canonical: null })
  })
})

describe('free pages', () => {
  it('seo.title, then the title, in the asked language or the other', () => {
    expect(pageMeta(pageRender(aboutUs), 'Nile', 'ar')).toEqual({ title: 'حكاية متجر النيل | Nile', description: 'إزاي بدأنا وبنشتغل إزاي.' })
    expect(pageMeta(pageRender(aboutUs), 'Nile', 'en')).toEqual({ title: 'About us | Nile', description: null })
    expect(pageMeta(pageRender(shipping), 'Nile', 'en')).toEqual({ title: 'سياسة الشحن | Nile', description: null })
  })

  it('indexed under its own address', () => {
    expect(catalogRobots(pageRender(aboutUs), null, 'https://shop.test', 'en')).toEqual({ noindex: false, canonical: 'https://shop.test/en/pages/about-us' })
  })
})
