import type { Category, ProductEntity, PublicStore, StorefrontRender, StorefrontTheme } from '@/core'
import categories from '@/core/test/fixtures/categories.demo.json'
import render from '@/core/test/fixtures/render-index.demo.json'
import productRender from '@/core/test/fixtures/render-product.demo.json'
import store from '@/core/test/fixtures/store.demo.json'
import theme from '@/core/test/fixtures/theme.demo.json'

/** Fresh copies of the demo answers, safe to change in a test. */
export const demo = {
  render: () => structuredClone(render) as unknown as StorefrontRender,
  /** The live /products/white-cotton-shirt page: sizes S, M (in stock) and L (sold out), no images, no reviews. */
  productRender: () => structuredClone(productRender) as unknown as StorefrontRender,
  product: () => structuredClone(productRender.entity) as unknown as ProductEntity,
  theme: () => structuredClone(theme) as unknown as StorefrontTheme,
  store: () => structuredClone(store) as unknown as PublicStore,
  categories: () => structuredClone(categories) as unknown as Category[],
}
