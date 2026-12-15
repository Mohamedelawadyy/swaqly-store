import { render as draw, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { CatalogListing } from '@/core'
import { demo } from '../test/fixtures'
import { browser, catalogCategories, listing, query, searchRender } from '../test/catalog'
import { SearchTemplate } from './search'

const page = (over: Partial<CatalogListing> = {}, locale: 'ar' | 'en' = 'ar') =>
  draw(
    <SearchTemplate render={searchRender()} store={demo.store()} locale={locale} categories={catalogCategories} listing={listing(over)} browser={browser} />,
  )

describe('Naseem search page', () => {
  it('search page shows q in the title and the search box', () => {
    page({ query: query({ q: 'قميص' }) })
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('نتايج البحث عن «قميص»')
    const box = within(screen.getByRole('search', { name: 'ابحث في المتجر' })).getByRole('searchbox')
    expect(box).toHaveValue('قميص')
    expect(box).toHaveAttribute('name', 'q')
  })

  it('without q it is every product', () => {
    page()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('كل المنتجات')
    expect(screen.queryByRole('navigation', { name: 'مسار الصفحة' })).toBeNull()
  })

  it('search hides option counts when q is set', () => {
    page({ query: query({ q: 'قميص' }) })
    const form = screen.getByRole('form', { name: 'فلترة المنتجات' })
    expect(within(form).getByRole('checkbox', { name: 'قطن' })).toBeInTheDocument()
    expect(form.querySelector('input[type=hidden][name=q]')).toHaveValue('قميص')
  })

  it('no results names the words and links the categories', () => {
    page({ query: query({ q: 'جاكيت' }), products: [], meta: { current_page: 1, per_page: 24, total: 0, last_page: 1 } })
    expect(screen.getByText('مفيش نتايج لـ «جاكيت»')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'رجالي' })).toHaveAttribute('href', '/categories/men')
  })

  it('English', () => {
    page({ query: query({ q: 'shirt' }) }, 'en')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Search results for “shirt”')
  })
})
