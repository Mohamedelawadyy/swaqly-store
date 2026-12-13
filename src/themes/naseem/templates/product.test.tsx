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
})
