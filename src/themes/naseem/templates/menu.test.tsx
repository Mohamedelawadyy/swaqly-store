import { render as draw, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { MenuSection, StorefrontProduct } from '@/core'
import fixture from '@/core/test/fixtures/render-index.demo.json'
import { demo } from '../test/fixtures'
import { MenuTemplate } from './menu'

const products = Object.values(fixture.data.products) as unknown as StorefrontProduct[]
const tee = products.find((p) => p.slug === 'basic-t-shirt')!
const shirt = products.find((p) => p.slug === 'white-cotton-shirt')!
const sections: MenuSection[] = [
  { id: 'c1', slug: 'sandwiches', name: 'ساندوتشات', items: [tee, { ...shirt, in_stock: false }] },
  { id: null, slug: null, name: '', items: [{ ...tee, id: 'x', slug: 'blocked', name: 'كفتة', purchasable: false } as StorefrontProduct] },
]
const page = (s: MenuSection[] | null, locale: 'ar' | 'en' = 'ar') =>
  draw(<MenuTemplate store={demo.store()} locale={locale} sections={s} />)

describe('Naseem menu', () => {
  it('a heading, a chip per group linking to its anchor, the rest named «أصناف تانية»', () => {
    page(sections)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('المنيو')
    const chips = within(screen.getByRole('navigation', { name: 'أقسام المنيو' })).getAllByRole('link')
    expect(chips.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['ساندوتشات', '#menu-sandwiches'],
      ['أصناف تانية', '#menu-others'],
    ])
    expect(document.getElementById('menu-sandwiches')).not.toBeNull()
    expect(screen.getByRole('heading', { level: 2, name: 'أصناف تانية' })).toBeInTheDocument()
  })

  it("each item's name opens its page; sold out and unavailable say so", () => {
    page(sections)
    expect(screen.getByRole('link', { name: tee.name })).toHaveAttribute('href', `/products/${tee.slug}`)
    expect(screen.getByText('خلص')).toBeInTheDocument()
    expect(screen.getByText('مش متاح دلوقتي')).toBeInTheDocument()
  })

  it("an item whose portions ran out today says so, with nothing to add", () => {
    page([{ id: 'c', slug: 'c', name: 'وجبات', items: [{ ...tee, today_left: 0 }] }])
    expect(screen.getByText('خلص النهارده')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: `أضف ${tee.name} للسلة` })).toBeNull()
  })

  it('an item with choices links to its page with «اختار»', () => {
    page([{ id: 'c', slug: 'c', name: 'وجبات', items: [shirt] }])
    expect(screen.getByRole('link', { name: `اختار ${shirt.name}` })).toHaveAttribute('href', `/products/${shirt.slug}`)
  })

  it('English', () => {
    page(sections, 'en')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Menu')
    expect(screen.getByRole('heading', { level: 2, name: 'More items' })).toBeInTheDocument()
    expect(screen.getByText('Sold out')).toBeInTheDocument()
  })

  it('failed to load, and empty', () => {
    page(null)
    expect(screen.getByRole('alert')).toHaveTextContent('مقدرناش نحمّل المنيو، جرّب تاني')
    page([])
    expect(screen.getByText('لسه مفيش أصناف في المنيو')).toBeInTheDocument()
  })
})
