import { describe, expect, it } from 'vitest'
import type { ProductEntity, StorefrontRender } from '@/core'
import fixture from '@/core/test/fixtures/render-product.demo.json'
import { pageMeta, productJsonLd } from './seo'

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
