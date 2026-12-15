import { render as draw, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { CatalogListing, PublicStore } from '@/core'
import { demo } from '../test/fixtures'
import { browser, catalogCategories, catalogProducts, categoryRender, listing, menShirts, query } from '../test/catalog'
import { CategoryTemplate } from './category'

function page(over: Partial<CatalogListing> = {}, opts: { store?: PublicStore; locale?: 'ar' | 'en'; category?: typeof menShirts } = {}) {
  return draw(
    <CategoryTemplate
      render={categoryRender(opts.category)}
      store={opts.store ?? demo.store()}
      locale={opts.locale ?? 'ar'}
      categories={catalogCategories}
      listing={listing(over)}
      browser={browser}
    />,
  )
}

const filterForm = () => screen.getByRole('form', { name: 'فلترة المنتجات' })

describe('Naseem category page', () => {
  it('draws crumbs, title, total and sub-category chips', () => {
    page()
    const crumbs = screen.getByRole('navigation', { name: 'مسار الصفحة' })
    expect(within(crumbs).getByRole('link', { name: 'الرئيسية' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('رجالي')
    expect(screen.getByText('30 منتج')).toBeInTheDocument()
    const chips = screen.getByRole('navigation', { name: 'أقسام رجالي' })
    expect(within(chips).getByRole('link', { name: /الكل/ })).toHaveAttribute('aria-current', 'page')
    expect(within(chips).getByRole('link', { name: 'قمصان · 10' })).toHaveAttribute('href', '/categories/men-shirts')
  })

  it('a child category has its parent in the crumbs and no chips', () => {
    page({}, { category: menShirts })
    const crumbs = screen.getByRole('navigation', { name: 'مسار الصفحة' })
    expect(within(crumbs).getByRole('link', { name: 'رجالي' })).toHaveAttribute('href', '/categories/men')
    expect(screen.queryByRole('navigation', { name: /^أقسام/ })).toBeNull()
  })

  it('merchant hero drawn above the listing', () => {
    const { container } = page()
    const hero = container.querySelector('section[data-section="hero"]')!
    expect(hero).not.toBeNull()
    expect(screen.getByRole('heading', { name: 'أهلًا بك في متجرنا' }).tagName).toBe('H2')
    const grid = screen.getByRole('list', { name: 'المنتجات' })
    expect(hero.compareDocumentPosition(grid) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('filter form holds one checkbox per option and the current choices checked', () => {
    page({ query: query({ 'f.material': 'linen', sort: 'price_asc' }) })
    const form = filterForm()
    expect(form).toHaveAttribute('method', 'get')
    expect(within(form).getByRole('checkbox', { name: /كتان/ })).toBeChecked()
    expect(within(form).getByRole('checkbox', { name: /قطن\s*12/ })).not.toBeChecked()
    expect(within(form).getByRole('checkbox', { name: /نعم/ })).toHaveAttribute('name', 'f.organic')
    expect(form.querySelector('input[type=hidden][name=sort]')).toHaveValue('price_asc')
    expect(within(form).getByRole('radio', { name: '4 نجوم وأكتر' })).toBeInTheDocument()
  })

  it('hides rating controls when reviews are off', () => {
    const store = { ...demo.store(), reviews: { ...demo.store().reviews, enabled: false } }
    page({}, { store })
    expect(screen.queryByRole('radio', { name: '4 نجوم وأكتر' })).toBeNull()
    expect(screen.queryByRole('option', { name: 'الأعلى تقييمًا' })).toBeNull()
    expect(screen.getByRole('option', { name: 'السعر: من الأقل' })).toBeInTheDocument()
  })

  it('active chip removes only its value', () => {
    page({ query: query({ 'f.material': ['cotton', 'linen'], rating: '4' }) })
    const active = screen.getByRole('list', { name: 'الفلاتر المختارة' })
    expect(within(active).getByRole('link', { name: 'شيل كتان' })).toHaveAttribute('href', '?f.material=cotton&rating=4')
    expect(within(active).getByRole('link', { name: 'شيل 4 نجوم وأكتر' })).toHaveAttribute('href', '?f.material=cotton&f.material=linen')
    expect(screen.getByRole('link', { name: 'مسح الكل' })).toHaveAttribute('href', '/categories/men')
  })

  it('show more links to the next page with the same filters', () => {
    page({ query: query({ 'f.material': 'cotton' }) })
    expect(screen.getByText('شاهدت 24 من 30')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'عرض المزيد' })).toHaveAttribute('href', '?f.material=cotton&page=2')
    expect(within(screen.getByRole('list', { name: 'المنتجات' })).getAllByRole('listitem')).toHaveLength(24)
  })

  it('a later page opened from outside links back to the first', () => {
    page({ query: query({ page: '2' }), products: catalogProducts.slice(24), meta: { current_page: 2, per_page: 24, total: 30, last_page: 2 } })
    expect(screen.queryByRole('link', { name: 'عرض المزيد' })).toBeNull()
    expect(screen.getByRole('link', { name: 'عرض المنتجات اللي قبل كده' })).toHaveAttribute('href', '/categories/men')
  })

  it('no stale "showing n of total" above the grid: the count below is the one that moves', () => {
    page({ query: query({ page: '2' }), products: catalogProducts.slice(24), meta: { current_page: 2, per_page: 24, total: 30, last_page: 2 } })
    expect(screen.queryByText(/^عرض \d+ من \d+$/)).toBeNull()
    expect(screen.getByText('شاهدت 30 من 30')).toBeInTheDocument()
  })

  it('no results offers clear filters and categories', () => {
    page({ query: query({ 'f.material': 'cotton' }), products: [], meta: { current_page: 1, per_page: 24, total: 0, last_page: 1 } })
    expect(screen.getByText('مفيش منتجات بالفلاتر دي')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'مسح الفلاتر' })).toHaveAttribute('href', '/categories/men')
    expect(screen.queryByRole('link', { name: 'عرض المزيد' })).toBeNull()
  })

  it('an empty category says so', () => {
    page({ products: [], meta: { current_page: 1, per_page: 24, total: 0, last_page: 1 }, filters: [] })
    expect(screen.getByText('مفيش منتجات في القسم ده لسه')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'تصفّح كل المنتجات' })).toHaveAttribute('href', '/search')
  })

  it('page beyond the last links to page 1', () => {
    page({ query: query({ page: '9' }), products: [], meta: { current_page: 9, per_page: 24, total: 30, last_page: 2 } })
    expect(screen.getByText('الصفحة دي مفيهاش منتجات')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'روح للصفحة الأولى' })).toHaveAttribute('href', '/categories/men')
  })

  it('failed products show retry', () => {
    page({ failed: true, products: [] })
    expect(screen.getByText('ما قدرناش نحمّل المنتجات')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'جرّب تاني' })).toBeInTheDocument()
  })

  it('dropped filters are mentioned; no filter form when filters failed', () => {
    page({ dropped: ['size'], filters: null })
    expect(screen.getByText('بعض الفلاتر مش متاحة دلوقتي')).toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'فلترة المنتجات' })).toBeNull()
  })

  it('English', () => {
    page({}, { locale: 'en' })
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Men')
    expect(screen.getByText('30 products')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Show more' })).toHaveAttribute('href', '?page=2')
  })
})
