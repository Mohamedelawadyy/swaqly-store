import { describe, expect, it } from 'vitest'
import { decodeSegments } from './path'

describe('decodeSegments', () => {
  it('decodes each segment into a storefront path', () => {
    expect(decodeSegments(undefined)).toBe('/')
    expect(decodeSegments([])).toBe('/')
    expect(decodeSegments(['products', '%D8%AA%D9%8A'])).toBe('/products/تي')
  })
  it('a malformed escape is null, not a thrown error', () => {
    expect(decodeSegments(['products', '%E0%A4%A'])).toBeNull()
    expect(decodeSegments(['%'])).toBeNull()
  })
})
