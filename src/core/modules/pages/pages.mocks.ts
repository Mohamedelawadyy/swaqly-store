import { http, type HttpHandler } from 'msw'
import type { Category, ProductEntity, StorefrontRender } from '../../contract'
import { catalogCategories } from '@/core/test/fixtures/catalog-products'
import { pageRender, storePages } from '@/core/test/fixtures/pages'
import render from '@/core/test/fixtures/render-index.demo.json'
import productRender from '@/core/test/fixtures/render-product.demo.json'
import { apiUrl, ok } from '../../mocks/http'
import { mockPreview } from '../../mocks/preview'
import { MOCK_RATING } from '@/core/modules/reviews/reviews.mocks'

const fixture = productRender as unknown as StorefrontRender
/** The demo shirt with the numbers of its mock reviews (reviews.mocks), so the summary and the list agree. */
const product: StorefrontRender = {
  ...fixture,
  entity: { ...(fixture.entity as object), rating: MOCK_RATING } as unknown as StorefrontRender['entity'],
}
const shirt = product.entity as unknown as ProductEntity

/** The same page with another product drawn in it. */
function productPage(path: string, entity: Record<string, unknown>): StorefrontRender {
  return { ...product, path, entity: entity as unknown as StorefrontRender['entity'] }
}

/** basic-t-shirt from the related products, with the live fields the related list leaves out filled in. */
function tShirt(): StorefrontRender {
  const base = Object.values(product.data.products).find((p) => p.slug === 'basic-t-shirt')!
  // Defaults for the page's own fields, in case the fixture's list entry lacks them; the entry's own values win.
  const pageFields: Record<string, unknown> = {
    brand: null,
    description_format: 'text',
    description_text: base.description,
    purchasable: true,
    purchase_block: 'none',
    input_fields: [],
    seo: { title: { ar: base.name, en: base.name }, description: { ar: '', en: '' } },
  }
  return productPage('/products/basic-t-shirt', { ...pageFields, ...base, type: 'product' })
}

const soldOut = () =>
  productPage('/products/sold-out', {
    ...shirt,
    slug: 'sold-out',
    in_stock: false,
    variants: shirt.variants.map((v) => ({ ...v, in_stock: false })),
  })

const notFound = (path: string) =>
  ok(
    {
      ...render,
      path,
      type: 'not_found',
      http_status: 404,
      document: { schemaVersion: 1, sections: [] },
      entity: null,
    },
    404,
  )

const hero = render.document.sections.find((s) => s.type === 'hero')!

/** A category page as the backend draws it: the category as entity, the merchant's hero above the listing. */
function categoryPage(path: string, category: Category): StorefrontRender {
  return {
    ...(render as unknown as StorefrontRender),
    path,
    type: 'category',
    http_status: 200,
    template: { ...render.template, type: 'category' } as StorefrontRender['template'],
    document: {
      schemaVersion: 1,
      sections: [{ ...hero, id: 'category-hero', settings: { ...hero.settings, height: 'small' } }],
    } as StorefrontRender['document'],
    entity: { ...category, type: 'category' } as StorefrontRender['entity'],
    cache_tags: [...render.cache_tags.slice(0, 3), `category:${category.id}`, `grid:category:${category.id}`],
  }
}

const searchPage = (): StorefrontRender => ({
  ...(render as unknown as StorefrontRender),
  path: '/search',
  type: 'search',
  http_status: 200,
  template: { ...render.template, type: 'search' } as StorefrontRender['template'],
  document: { schemaVersion: 1, sections: [] } as unknown as StorefrontRender['document'],
  entity: null,
  cache_tags: render.cache_tags.slice(0, 3),
})

/**
 * GET /storefront/render: "/" is the demo home page; three products (one with sizes, one without, one sold out);
 * /categories/{men|women|men-shirts} the category pages; /search the search page; /pages/{about-us|shipping} free
 * pages; anything else is the backend's 404 page.
 */
export const pagesHandlers: HttpHandler[] = [
  http.get(apiUrl('/render'), async ({ request }) => {
    const preview = mockPreview(request)
    if (preview && 'refused' in preview) return preview.refused
    const answer = renderAnswer(new URL(request.url).searchParams.get('path') ?? '')
    if (!preview) return answer
    // A preview answers the same page, marked as one (never cache it).
    const body = (await answer.json()) as { data: Record<string, unknown> }
    return ok({ ...body.data, preview: true }, answer.status)
  }),
]

function renderAnswer(path: string) {
  if (path === '/') return ok(render)
  if (path === '/products/white-cotton-shirt') return ok(product)
  if (path === '/products/basic-t-shirt') return ok(tShirt())
  if (path === '/products/sold-out') return ok(soldOut())
  if (path === '/search') return ok(searchPage())
  const category = path.startsWith('/categories/')
    ? catalogCategories.find((c) => `/categories/${c.slug}` === path)
    : undefined
  if (category) return ok(categoryPage(path, category))
  const page = storePages.find((p) => `/pages/${p.slug}` === path)
  if (page) return ok(pageRender(page))
  return notFound(path)
}
