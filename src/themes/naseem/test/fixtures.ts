import type { Category, PublicStore, StorefrontRender, StorefrontTheme } from '@/core'
import categories from '@/core/test/fixtures/categories.demo.json'
import render from '@/core/test/fixtures/render-index.demo.json'
import store from '@/core/test/fixtures/store.demo.json'
import theme from '@/core/test/fixtures/theme.demo.json'

/** Fresh copies of the demo answers, safe to change in a test. */
export const demo = {
  render: () => structuredClone(render) as unknown as StorefrontRender,
  theme: () => structuredClone(theme) as unknown as StorefrontTheme,
  store: () => structuredClone(store) as unknown as PublicStore,
  categories: () => structuredClone(categories) as unknown as Category[],
}
