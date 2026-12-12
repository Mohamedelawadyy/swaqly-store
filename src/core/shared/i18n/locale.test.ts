import { describe, expect, it } from 'vitest'
import { dirOf, localizedHref, splitLocalePath } from './locale'

describe('locale', () => {
  it('direction', () => {
    expect(dirOf('ar')).toBe('rtl')
    expect(dirOf('en')).toBe('ltr')
  })
  it('splits the English prefix', () => {
    expect(splitLocalePath('/en/products/x')).toEqual({ locale: 'en', path: '/products/x' })
    expect(splitLocalePath('/en')).toEqual({ locale: 'en', path: '/' })
  })
  it('Arabic has no prefix', () => {
    expect(splitLocalePath('/')).toEqual({ locale: 'ar', path: '/' })
    expect(splitLocalePath('/english')).toEqual({ locale: 'ar', path: '/english' })
  })
  it('builds hrefs', () => {
    expect(localizedHref('ar', '/categories/men')).toBe('/categories/men')
    expect(localizedHref('en', '/categories/men')).toBe('/en/categories/men')
    expect(localizedHref('en', '/')).toBe('/en')
  })
})
