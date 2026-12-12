import { http, type HttpHandler } from 'msw'
import type { ProductEntity, StorefrontRender } from '../../contract'
import render from '@/core/test/fixtures/render-index.demo.json'
import productRender from '@/core/test/fixtures/render-product.demo.json'
import { apiUrl, ok } from '../../mocks/http'

const product = productRender as unknown as StorefrontRender
const shirt = product.entity as unknown as ProductEntity

/** The same page with another product drawn in it. */
function productPage(path: string, entity: Record<string, unknown>): StorefrontRender {
  return { ...product, path, entity: entity as unknown as StorefrontRender['entity'] }
}

/** basic-t-shirt from the related products, with the live fields the related list leaves out filled in. */
function tShirt(): StorefrontRender {
  const base = Object.values(product.data.products).find((p) => p.slug === 'basic-t-shirt')!
  return productPage('/products/basic-t-shirt', {
    brand: null,
    description_format: 'text',
    description_text: base.description,
    purchasable: true,
    purchase_block: 'none',
    input_fields: [],
    seo: { title: { ar: base.name, en: base.name }, description: { ar: '', en: '' } },
    ...base,
    type: 'product',
  })
}

const soldOut = () =>
  productPage('/products/sold-out', {
    ...shirt,
    slug: 'sold-out',
    in_stock: false,
    variants: shirt.variants.map((v) => ({ ...v, in_stock: false })),
  })

const notFound = (path: string) =>
  ok({ ...render, path, type: 'not_found', http_status: 404, document: { schemaVersion: 1, sections: [] }, entity: null }, 404)

/**
 * GET /storefront/render: "/" is the demo home page; three products (one with sizes, one without, one sold out);
 * /categories/* answers type category (real in the backend, but Naseem has no category template yet); anything else
 * is the backend's 404 page.
 */
export const pagesHandlers: HttpHandler[] = [
  http.get(apiUrl('/render'), ({ request }) => {
    const path = new URL(request.url).searchParams.get('path') ?? ''
    if (path === '/') return ok(render)
    if (path === '/products/white-cotton-shirt') return ok(product)
    if (path === '/products/basic-t-shirt') return ok(tShirt())
    if (path === '/products/sold-out') return ok(soldOut())
    if (path.startsWith('/categories/')) return ok({ ...render, path, type: 'category', http_status: 200 })
    return notFound(path)
  }),
]
