import { describe, expect, it } from 'vitest'
import type { StorefrontRenderData } from '../../contract'
import render from '@/core/test/fixtures/render-index.demo.json'
import { linkHref } from './links'

const data = render.data as unknown as StorefrontRenderData
const men = Object.values(data.categories).find((c) => c.slug === 'men')!
const product = Object.values(data.products)[0]!

describe('linkHref', () => {
  it('none is null', () => expect(linkHref({ type: 'none' }, data, 'ar')).toBeNull())
  it('null is null', () => expect(linkHref(null, data, 'ar')).toBeNull())
  it('category', () => {
    expect(linkHref({ type: 'category', id: men.id }, data, 'ar')).toBe('/categories/men')
    expect(linkHref({ type: 'category', id: men.id }, data, 'en')).toBe('/en/categories/men')
  })
  it('product', () => expect(linkHref({ type: 'product', id: product.id }, data, 'ar')).toBe(`/products/${product.slug}`))
  it('a reference not in data is null', () => expect(linkHref({ type: 'category', id: 'gone' }, data, 'ar')).toBeNull())
  it('only safe urls', () => {
    expect(linkHref({ type: 'url', url: 'javascript:alert(1)' }, data, 'ar')).toBeNull()
    expect(linkHref({ type: 'url', url: '//evil.test' }, data, 'ar')).toBeNull()
    expect(linkHref({ type: 'url', url: '/\\evil.test' }, data, 'ar')).toBeNull()
    expect(linkHref({ type: 'url', url: '\\\\evil.test' }, data, 'ar')).toBeNull()
    expect(linkHref({ type: 'url', url: '/\tevil.test' }, data, 'ar')).toBeNull()
    expect(linkHref({ type: 'url', url: 'https://wa.me/20100' }, data, 'ar')).toBe('https://wa.me/20100')
    expect(linkHref({ type: 'url', url: '/pages/about' }, data, 'en')).toBe('/en/pages/about')
  })
})
