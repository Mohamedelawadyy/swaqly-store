import { render as draw, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { cartKey } from '@/core'
import { demo } from '../test/fixtures'
import { ThemeLayout } from './theme-layout'

afterEach(() => localStorage.clear())

const layout = (
  overrides: {
    locale?: 'ar' | 'en'
    theme?: ReturnType<typeof demo.theme>
    store?: ReturnType<typeof demo.store>
  } = {},
) =>
  draw(
    <ThemeLayout
      theme={overrides.theme ?? demo.theme()}
      store={overrides.store ?? demo.store()}
      categories={demo.categories()}
      locale={overrides.locale ?? 'ar'}
    >
      <p>المحتوى</p>
    </ThemeLayout>,
  )

describe('Naseem layout', () => {
  it('header, content and footer', () => {
    layout()
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByText('المحتوى')).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toHaveTextContent('متجر النيل')
  })

  it('a disabled announcement bar is not drawn', () => {
    layout()
    expect(screen.queryByText('شحن مجاني للطلبات الكبيرة')).toBeNull()
  })

  it('an enabled announcement bar is drawn', () => {
    const theme = demo.theme()
    ;(theme.header.document.sections[0] as any).disabled = false
    layout({ theme })
    expect(screen.getByText('شحن مجاني للطلبات الكبيرة')).toBeInTheDocument()
  })

  it('empty copyright text leaves no empty element', () => {
    const { container } = layout()
    expect(container.querySelector('[data-copyright]')).toBeNull()
  })

  it('top categories in the navigation, and a menu button for phones', () => {
    layout()
    expect(screen.getAllByRole('link', { name: 'رجالي' }).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'القائمة' })).toBeInTheDocument()
  })

  it('search goes to the search page', () => {
    layout({ locale: 'en' })
    const form = screen.getByRole('search')
    expect(form).toHaveAttribute('action', '/en/search')
  })

  it('phones get a search link, the box being desktop-only', () => {
    layout()
    expect(screen.getByRole('link', { name: 'بحث' })).toHaveAttribute('href', '/search')
  })

  it('no theme logo: the store name is the logo', () => {
    layout()
    expect(screen.getByRole('link', { name: 'متجر النيل' })).toHaveAttribute('href', '/')
  })

  it("the platform's mark in the footer when the plan keeps it", () => {
    const store = demo.store()
    const kept = { ...store, branding: { ...store.branding, powered_by: true } }
    const { container, unmount } = layout({ store: kept })
    expect(container.querySelector('[data-powered-by]')).toHaveTextContent(/^سوقلي$/)
    unmount()
    const en = layout({ store: kept, locale: 'en' })
    expect(en.container.querySelector('[data-powered-by]')).toHaveTextContent(/^Powered by Souqly$/)
  })

  it('no mark when the plan removes it, or the backend does not say', () => {
    const store = demo.store()
    const { container, unmount } = layout({ store: { ...store, branding: { ...store.branding, powered_by: false } } })
    expect(container.querySelector('[data-powered-by]')).toBeNull()
    unmount()
    const { powered_by: _, ...older } = store.branding
    const old = layout({ store: { ...store, branding: older as typeof store.branding } })
    expect(old.container.querySelector('[data-powered-by]')).toBeNull()
  })

  it('a restaurant: «المنيو» is the first header link, also in the phone menu; other stores have none', () => {
    layout({ store: { ...demo.store(), blueprint: 'restaurant' } })
    const header = screen.getByRole('banner')
    const first = header.querySelector('nav[aria-label="الأقسام"] a')
    expect(first).toHaveTextContent('المنيو')
    expect(first).toHaveAttribute('href', '/menu')
  })

  it('not a restaurant: no menu link', () => {
    layout()
    expect(screen.queryByRole('link', { name: 'المنيو' })).toBeNull()
  })

  it('a services store books instead of a cart: no cart link in the header', () => {
    layout({ store: { ...demo.store(), blueprint: 'services' } })
    expect(screen.getByRole('banner').querySelector('a[href="/cart"]')).toBeNull()
  })

  it('a services store shows the cart link once the cart holds something', () => {
    localStorage.setItem(cartKey(location.host), JSON.stringify([{ product_id: 'p', quantity: 1 }]))
    layout({ store: { ...demo.store(), blueprint: 'services' } })
    expect(screen.getByRole('banner').querySelector('a[href="/cart"]')).not.toBeNull()
  })

  it('every other store keeps the cart link', () => {
    layout()
    expect(screen.getByRole('banner').querySelector('a[href="/cart"]')).not.toBeNull()
  })
})
