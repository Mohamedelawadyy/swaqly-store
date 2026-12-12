import { describe, expect, it } from 'vitest'
import type { PublicStore, StorefrontRender, StorefrontTheme } from '../src/contract'
import render from './fixtures/render-index.demo.json'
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
})
