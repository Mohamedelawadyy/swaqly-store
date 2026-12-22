import { describe, expect, it } from 'vitest'
import type { Category, StorefrontProduct } from '../../contract'
import { isRestaurant, menuSections } from './menu'

const cat = (id: string, position: number, parent_id: string | null = null, is_active = true) =>
  ({ id, slug: `s-${id}`, parent_id, position, is_active, status: 'active', name: { ar: `ق ${id}`, en: `C ${id}` }, name_text: `ق ${id}` }) as unknown as Category
const product = (id: string, category: string | null) =>
  ({ id, slug: `p-${id}`, category: category ? { id: category, slug: `s-${category}`, name: category } : null }) as unknown as StorefrontProduct

describe('isRestaurant', () => {
  it('only the restaurant business type', () => {
    expect(isRestaurant({ blueprint: 'restaurant' })).toBe(true)
    expect(isRestaurant({ blueprint: 'fashion' })).toBe(false)
    expect(isRestaurant({})).toBe(false)
  })
})

describe('menuSections', () => {
  const categories = [cat('A', 2), cat('B', 1), cat('B1', 1, 'B'), cat('X', 3, null, false)]
  const products = [product('1', 'A'), product('2', 'B1'), product('3', 'X'), product('4', null), product('5', 'A')]

  it("groups in the merchant's order, a sub-category after its parent, empty groups dropped, the rest last", () => {
    const sections = menuSections(categories, products, 'en')
    expect(sections.map((s) => s.id)).toEqual(['B1', 'A', null])
    expect(sections[0]).toMatchObject({ slug: 's-B1', name: 'C B1' })
    expect(sections[1]!.items.map((p) => p.id)).toEqual(['1', '5'])
    expect(sections[2]).toMatchObject({ slug: null, name: '' })
    expect(sections[2]!.items.map((p) => p.id)).toEqual(['3', '4'])
  })

  it('a sub-category under a hidden parent is hidden with its branch: its items go to the rest', () => {
    const cats = [cat('D', 1, null, false), cat('D1', 1, 'D'), cat('A', 2)]
    const sections = menuSections(cats, [product('1', 'D1'), product('2', 'A')], 'ar')
    expect(sections.map((s) => s.id)).toEqual(['A', null])
    expect(sections[1]!.items.map((p) => p.id)).toEqual(['1'])
  })

  it('no products: no sections', () => {
    expect(menuSections(categories, [], 'ar')).toEqual([])
  })
})
