import type { Category, PublicStore, StorefrontRender, StorefrontTheme } from '@souqly/core'
import categories from '../../../packages/core/test/fixtures/categories.demo.json'
import render from '../../../packages/core/test/fixtures/render-index.demo.json'
import store from '../../../packages/core/test/fixtures/store.demo.json'
import theme from '../../../packages/core/test/fixtures/theme.demo.json'

/** Fresh copies of the demo answers, safe to change in a test. */
export const demo = {
  render: () => structuredClone(render) as unknown as StorefrontRender,
  theme: () => structuredClone(theme) as unknown as StorefrontTheme,
  store: () => structuredClone(store) as unknown as PublicStore,
  categories: () => structuredClone(categories) as unknown as Category[],
}
