import { render as draw, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { demo } from '../test/fixtures'
import { ThemeLayout } from './theme-layout'

const layout = (overrides: { locale?: 'ar' | 'en'; theme?: ReturnType<typeof demo.theme> } = {}) =>
  draw(
    <ThemeLayout theme={overrides.theme ?? demo.theme()} store={demo.store()} categories={demo.categories()} locale={overrides.locale ?? 'ar'}>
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
})
