import { describe, expect, it } from 'vitest'
import { isProductEntity, type PublicStore, type StorefrontRender, type StorefrontTheme } from '../contract'
import render from './fixtures/render-index.demo.json'
import productRender from './fixtures/render-product.demo.json'
import store from './fixtures/store.demo.json'
import theme from './fixtures/theme.demo.json'

describe('contract fixtures', () => {
  it('the demo answers match the generated types', () => {
    const t = theme as unknown as StorefrontTheme
    const r = render as unknown as StorefrontRender
    const s = store as unknown as PublicStore
    expect(t.theme.key).toBe('souqly-basic')
    expect(r.type).toBe('index')
    expect(r.document.sections).toHaveLength(4)
    expect(s.slug).toBe('demo')
  })

  it('the live product fixture is a product entity', () => {
    const r = productRender as unknown as StorefrontRender
    expect(isProductEntity(r.entity)).toBe(true)
    const doc = r.document as unknown as { sections: { type: string; version: number }[] }
    expect(doc.sections.map((s) => `${s.type}@${s.version}`)).toEqual(['productMain@1', 'productGrid@1'])
    expect(isProductEntity({ ...(r.entity as object), purchasable: undefined } as unknown as StorefrontRender['entity'])).toBe(false)
    expect(isProductEntity(null)).toBe(false)
  })
})
