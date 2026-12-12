import { describe, expect, it, vi } from 'vitest'
import render from '@/core/test/fixtures/render-index.demo.json'
import theme from '@/core/test/fixtures/theme.demo.json'
import type { SectionComponent } from './module'
import { resolveSections } from './render-sections'

const C: SectionComponent = () => null
const mod = {
  key: 'souqly-basic',
  sections: { 'hero@1': C, 'categoryList@1': C, 'productGrid@1': C, 'newsletter@1': C, 'header@2': C, 'announcementBar@1': C },
}

describe('resolveSections', () => {
  it('keeps the document order', () => {
    const out = resolveSections(mod, render.document)
    expect(out.map((r) => r.section.type)).toEqual(['hero', 'categoryList', 'productGrid', 'newsletter'])
  })

  it('skips disabled sections', () => {
    const out = resolveSections(mod, theme.header.document)
    expect(out.map((r) => r.section.type)).toEqual(['header'])
  })

  it('skips an unsupported version and logs it once', () => {
    const log = vi.fn()
    const doc = { schemaVersion: 1, sections: [{ id: 'h', type: 'header', version: 3, settings: {}, blocks: [] }] }
    expect(resolveSections(mod, doc, log)).toEqual([])
    expect(log).toHaveBeenCalledTimes(1)
    expect(log).toHaveBeenCalledWith('unsupported_section', { theme: 'souqly-basic', type: 'header', version: 3 })
  })

  it('logs broken sections', () => {
    const log = vi.fn()
    resolveSections(mod, { sections: [{ id: 'x' }] }, log)
    expect(log).toHaveBeenCalledWith('invalid_sections', { theme: 'souqly-basic', count: 1 })
  })
})
