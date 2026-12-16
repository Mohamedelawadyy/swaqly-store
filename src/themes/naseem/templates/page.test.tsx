import { render as draw, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { StorefrontRender } from '@/core'
import { aboutUs, pageRender, shipping, type PageEntity } from '@/core/test/fixtures/pages'
import { demo } from '../test/fixtures'
import { PageTemplate } from './page'

const page = (render: StorefrontRender = pageRender(), locale: 'ar' | 'en' = 'ar') =>
  draw(<PageTemplate render={render} store={demo.store()} locale={locale} />)

const withBody = (body: PageEntity['body']) => pageRender({ ...aboutUs, body })

describe('Naseem free page', () => {
  it('draws crumbs, the title as the only h1, and the body', () => {
    page()
    const crumbs = screen.getByRole('navigation', { name: 'مسار الصفحة' })
    expect(within(crumbs).getByRole('link', { name: 'الرئيسية' })).toHaveAttribute('href', '/')
    expect(within(crumbs).getByText('من إحنا')).toHaveAttribute('aria-current', 'page')
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('من إحنا')
    expect(screen.getByRole('heading', { level: 2, name: 'قصتنا' })).toBeInTheDocument()
    expect(screen.getByText('خامات طبيعية بس')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'سياسة الشحن' })).toHaveAttribute('href', '/pages/shipping')
  })

  it('English with English links', () => {
    page(pageRender(), 'en')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('About us')
    expect(screen.getByRole('link', { name: 'Shipping policy' })).toHaveAttribute('href', '/en/pages/shipping')
  })

  it('cleans the body: no scripts, no handlers', () => {
    const { container } = page(withBody({ ar: '<p>أهلًا</p><script>alert(1)</script><p onclick="x()">تاني</p><img src="x" onerror="y()">', en: '' }))
    expect(screen.getByText('أهلًا')).toBeInTheDocument()
    expect(container.querySelector('script')).toBeNull()
    expect(container.querySelector('[onclick], [onerror], img')).toBeNull()
  })

  it('a language with no text shows the other one', () => {
    page(pageRender(shipping), 'en')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('سياسة الشحن')
    expect(screen.getByText('بنوصّل لكل المحافظات في 2 لـ 4 أيام.')).toBeInTheDocument()
  })

  it('draws only the sections the theme allows on a page, the hero heading below the h1', () => {
    const render = pageRender()
    const doc = render.document as unknown as { sections: Array<Record<string, unknown>> }
    const footer = { id: 'not-here', type: 'footer', version: 1, disabled: false, locked: false, settings: {}, blocks: [] }
    page({ ...render, document: { ...doc, sections: [...doc.sections, footer] } as unknown as StorefrontRender['document'] })
    expect(screen.getByRole('heading', { name: 'أهلًا بك في متجرنا' }).tagName).toBe('H2')
    expect(screen.queryByRole('contentinfo')).toBeNull()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })

  it('without a page entity it is the not-found page', () => {
    page({ ...pageRender(), entity: null })
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('الصفحة دي مش موجودة')
  })
})
