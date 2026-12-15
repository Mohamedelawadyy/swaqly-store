import type { CatalogListing, Category, StorefrontFilter, StorefrontRender } from '@/core'
import { parseCatalogQuery } from '@/core/modules/catalog'
import { catalogCategories, catalogProducts, menShirts } from '@/core/test/fixtures/catalog-products'
import { demo } from './fixtures'

/** Catalogue pages for the template tests: the men category (with its child men-shirts) and the search page. */
export const men = catalogCategories.find((c) => c.slug === 'men') as Category
export { catalogCategories, catalogProducts, menShirts }

export const filters: StorefrontFilter[] = [
  {
    key: 'material',
    type: 'select',
    label_text: 'الخامة',
    options: [
      { value: 'cotton', label_text: 'قطن', count: 12 },
      { value: 'linen', label_text: 'كتان', count: 7 },
    ],
  },
  { key: 'organic', type: 'boolean', label_text: 'قطن عضوي', options: [{ value: 'true', label_text: 'نعم', count: 5 }] },
]

export const query = (params: Record<string, string | string[]> = {}, reviews = true) => parseCatalogQuery(params, { reviews })

export function listing(over: Partial<CatalogListing> = {}): CatalogListing {
  return {
    query: query(),
    products: catalogProducts.slice(0, 24),
    meta: { current_page: 1, per_page: 24, total: 30, last_page: 2 },
    filters,
    dropped: [],
    failed: false,
    ...over,
  }
}

export function categoryRender(category: Category = men): StorefrontRender {
  const home = demo.render()
  const doc = home.document as unknown as { schemaVersion: number; sections: Array<{ type: string; id: string }> }
  const hero = doc.sections.find((s) => s.type === 'hero')!
  return {
    ...home,
    path: `/categories/${category.slug}`,
    type: 'category',
    document: { ...doc, sections: [{ ...hero, id: 'category-hero' }] } as unknown as StorefrontRender['document'],
    entity: { ...category, type: 'category' } as StorefrontRender['entity'],
  }
}

export function searchRender(): StorefrontRender {
  const home = demo.render()
  return { ...home, path: '/search', type: 'search', document: { schemaVersion: 1, sections: [] } as unknown as StorefrontRender['document'], entity: null }
}

export const browser = { apiUrl: 'https://api.test/api/v1', store: 'demo', deviceId: 'device-0123456789abcdef' }
