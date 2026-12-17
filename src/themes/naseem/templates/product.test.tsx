import { render as draw, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { demo } from '../test/fixtures'
import { ProductTemplate } from './product'

describe('Naseem product page', () => {
  it('draws productMain, then the related products', () => {
    draw(<ProductTemplate render={demo.productRender()} store={demo.store()} locale="ar" />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('قميص قطن أبيض')
    expect(screen.getByRole('heading', { name: 'قد يعجبك أيضًا' })).toBeInTheDocument()
  })

  it('without a product entity it is the not-found page', () => {
    draw(<ProductTemplate render={{ ...demo.productRender(), entity: null }} store={demo.store()} locale="ar" />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('الصفحة دي مش موجودة')
  })

  it('the reviews block comes right after productMain, before the related products', () => {
    const { container } = draw(<ProductTemplate render={demo.productRender()} store={demo.store()} locale="ar" />)
    const h1 = screen.getByRole('heading', { level: 1 })
    const reviews = screen.getByRole('region', { name: 'تقييمات العملاء' })
    const related = screen.getByRole('heading', { name: 'قد يعجبك أيضًا' })
    expect(h1.compareDocumentPosition(reviews) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(reviews.compareDocumentPosition(related) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(container.querySelectorAll('#reviews')).toHaveLength(1)
  })
})
