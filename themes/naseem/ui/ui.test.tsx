import type { StorefrontProduct } from '@souqly/core'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import fixture from '../../../packages/core/test/fixtures/render-index.demo.json'
import { Button } from './button'
import { Input } from './input'
import { ProductCard } from './product-card'

const shirt = Object.values(fixture.data.products).find((p) => p.price.compare_at_amount === 60000) as unknown as StorefrontProduct
const plain: StorefrontProduct = { ...shirt, price: { ...shirt.price, compare_at_amount: null } }

describe('ProductCard', () => {
  it('shows the discount from the two prices', () => {
    const { container } = render(<ProductCard product={shirt} locale="ar" />)
    expect(screen.getByText('خصم 25%')).toBeInTheDocument()
    expect(container.textContent).toMatch(/٤٥٠|450/)
    expect(container.querySelector('s')?.textContent).toMatch(/٦٠٠|600/)
  })

  it('English discount label and product link', () => {
    render(<ProductCard product={shirt} locale="en" />)
    expect(screen.getByText('25% off')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: shirt.name })).toHaveAttribute('href', `/en/products/${shirt.slug}`)
  })

  it('no was-price: no badge, no strike-through', () => {
    const { container } = render(<ProductCard product={plain} locale="ar" />)
    expect(screen.queryByText(/خصم/)).toBeNull()
    expect(container.querySelector('s')).toBeNull()
  })

  it('no images: a placeholder, no <img>', () => {
    const { container } = render(<ProductCard product={{ ...shirt, images: [] }} locale="ar" />)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('[data-media-placeholder]')).not.toBeNull()
  })

  it('no reviews yet: no stars', () => {
    render(<ProductCard product={shirt} locale="ar" />)
    expect(screen.queryByLabelText(/تقييم/)).toBeNull()
  })

  it('stars when there are reviews', () => {
    const rated = { ...shirt, rating: { average: 4.5, count: 12, breakdown: shirt.rating!.breakdown } }
    render(<ProductCard product={rated} locale="ar" />)
    expect(screen.getByLabelText('تقييم 4.5 من 5، 12 تقييم')).toBeInTheDocument()
  })
})

describe('Button', () => {
  it('a link when it has an href, a button otherwise', () => {
    render(
      <>
        <Button href="/x">رابط</Button>
        <Button>زرار</Button>
      </>,
    )
    expect(screen.getByRole('link', { name: 'رابط' })).toHaveAttribute('href', '/x')
    expect(screen.getByRole('button', { name: 'زرار' })).toHaveAttribute('type', 'button')
  })
})

describe('Input', () => {
  it('always has a real label, even hidden', () => {
    render(<Input label="البريد الإلكتروني" hideLabel type="email" />)
    expect(screen.getByLabelText('البريد الإلكتروني')).toHaveAttribute('type', 'email')
  })
})
