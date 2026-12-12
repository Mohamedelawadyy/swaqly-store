import { describe, expect, it } from 'vitest'
import render from '@/core/test/fixtures/render-index.demo.json'
import { parseDocument } from './document'

describe('parseDocument', () => {
  it('reads the demo home page', () => {
    const result = parseDocument(render.document)
    expect(result.sections.map((s) => `${s.type}@${s.version}`)).toEqual([
      'hero@1',
      'categoryList@1',
      'productGrid@1',
      'newsletter@1',
    ])
    expect(result.invalid).toBe(0)
    expect(result.sections[0]?.blocks.map((b) => b.type)).toEqual(['heading', 'button'])
  })
  it('drops a broken section and counts it', () => {
    const doc = { schemaVersion: 1, sections: [{ id: 'x', version: 1, settings: {} }, render.document.sections[0]] }
    const result = parseDocument(doc)
    expect(result.sections).toHaveLength(1)
    expect(result.invalid).toBe(1)
  })
  it('anything that is not a document is empty', () => {
    expect(parseDocument(null)).toEqual({ sections: [], invalid: 0 })
    expect(parseDocument({ sections: 'x' })).toEqual({ sections: [], invalid: 0 })
  })
})
