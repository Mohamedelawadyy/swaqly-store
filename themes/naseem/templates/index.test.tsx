import { render as draw, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { demo } from '../test/fixtures'
import { IndexTemplate } from './index'

describe('Naseem home page', () => {
  it('draws the demo home page in Arabic', () => {
    draw(<IndexTemplate render={demo.render()} store={demo.store()} locale="ar" />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('أهلًا بك في متجرنا')
    expect(screen.getByText('تسوق الآن')).toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(6)
    const cats = screen.getByRole('region', { name: 'تسوق حسب التصنيف' })
    expect(within(cats).getAllByRole('link')).toHaveLength(2)
    expect(screen.getByRole('heading', { name: 'اشترك في نشرتنا' })).toBeInTheDocument()
  })

  it('English text and links', () => {
    draw(<IndexTemplate render={demo.render()} store={demo.store()} locale="en" />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Welcome to our store')
    const cats = screen.getByRole('region', { name: 'Shop by category' })
    for (const a of within(cats).getAllByRole('link')) expect(a.getAttribute('href')).toMatch(/^\/en\/categories\//)
  })

  it('a product no longer in data is left out', () => {
    const r = demo.render()
    const ids = r.data.sections['products-1']!.products!
    for (const id of ids.slice(1)) delete r.data.products[id]
    draw(<IndexTemplate render={r} store={demo.store()} locale="ar" />)
    expect(screen.getAllByRole('article')).toHaveLength(1)
  })

  it('a grid with nothing left is not drawn at all', () => {
    const r = demo.render()
    r.data.products = {}
    draw(<IndexTemplate render={r} store={demo.store()} locale="ar" />)
    expect(screen.queryByText('منتجات مختارة')).toBeNull()
  })

  it('category list respects its limit', () => {
    const r = demo.render()
    const section = r.document.sections.find((s: any) => s.type === 'categoryList') as any
    section.settings.limit = 1
    draw(<IndexTemplate render={r} store={demo.store()} locale="ar" />)
    const cats = screen.getByRole('region', { name: 'تسوق حسب التصنيف' })
    expect(within(cats).getAllByRole('link')).toHaveLength(1)
  })

  it('a hero button that goes nowhere has no empty href', () => {
    const { container } = draw(<IndexTemplate render={demo.render()} store={demo.store()} locale="ar" />)
    for (const a of container.querySelectorAll('a')) expect(a.getAttribute('href')).toBeTruthy()
  })

  it('a hero without an image draws no <img>', () => {
    const { container } = draw(<IndexTemplate render={demo.render()} store={demo.store()} locale="ar" />)
    expect(container.querySelector('section[data-section="hero"] img')).toBeNull()
  })

  it('newsletter is not drawn when the store has it off', () => {
    const store = demo.store()
    ;(store as any).newsletter.state = 'off'
    draw(<IndexTemplate render={demo.render()} store={store} locale="ar" />)
    expect(screen.queryByText('اشترك في نشرتنا')).toBeNull()
  })
})

describe('hero buttons', () => {
  it('a button with no link goes to the catalogue', () => {
    draw(<IndexTemplate render={demo.render()} store={demo.store()} locale="ar" />)
    expect(screen.getByRole('link', { name: 'تسوق الآن' })).toHaveAttribute('href', '/search')
  })

  it('a button pointing at a category no longer available is not drawn', () => {
    const r = demo.render()
    const hero = r.document.sections[0] as any
    hero.blocks[1].settings.link = { type: 'category', id: 'gone' }
    draw(<IndexTemplate render={r} store={demo.store()} locale="ar" />)
    expect(screen.queryByText('تسوق الآن')).toBeNull()
  })
})

describe('hero layout', () => {
  it('buttons keep their own width', () => {
    const { container } = draw(<IndexTemplate render={demo.render()} store={demo.store()} locale="ar" />)
    const column = container.querySelector('section[data-section="hero"] h1')?.parentElement
    expect(column?.className).toContain('nsm:items-start')
  })
})
