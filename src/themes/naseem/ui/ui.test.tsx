import type { StorefrontProduct } from '@/core'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import fixture from '@/core/test/fixtures/render-index.demo.json'
import { Button } from './button'
import { Input } from './input'
import { Media } from './media'
import { ProductCard } from './product-card'

const shirt = Object.values(fixture.data.products).find(
  (p) => p.price.compare_at_amount === 60000,
) as unknown as StorefrontProduct
const tee = Object.values(fixture.data.products).find((p) => p.slug === 'basic-t-shirt') as unknown as StorefrontProduct
const sized = Object.values(fixture.data.products).find(
  (p) => p.slug === 'white-cotton-shirt',
) as unknown as StorefrontProduct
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

  it('a sold-out product says so', () => {
    render(<ProductCard product={{ ...plain, in_stock: false }} locale="ar" />)
    expect(screen.getByText('نفدت الكمية')).toBeInTheDocument()
  })

  it('an in-stock product has no sold-out mark', () => {
    render(<ProductCard product={plain} locale="en" />)
    expect(screen.queryByText('Sold out')).toBeNull()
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

describe('ProductCard quick add', () => {
  it('a product with nothing to choose gets a «+» named after it', () => {
    render(<ProductCard product={tee} locale="ar" />)
    expect(screen.getByRole('button', { name: `أضف ${tee.name} للسلة` })).toBeInTheDocument()
  })

  it('English label', () => {
    render(<ProductCard product={tee} locale="en" />)
    expect(screen.getByRole('button', { name: `Add ${tee.name} to cart` })).toBeInTheDocument()
  })

  it('a product with sizes gets none: its page is where the size is chosen', () => {
    render(<ProductCard product={sized} locale="ar" />)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('none when the store books instead (quickAdd false)', () => {
    render(<ProductCard product={tee} locale="ar" quickAdd={false} />)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('pressing it stays on the page', () => {
    const before = location.href
    render(<ProductCard product={tee} locale="ar" />)
    fireEvent.click(screen.getByRole('button', { name: `أضف ${tee.name} للسلة` }))
    expect(location.href).toBe(before)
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

describe('Media', () => {
  it('sends pictures from an allowed host through the optimizer', () => {
    process.env.NEXT_PUBLIC_IMAGE_HOSTS = 'api.example.com'
    const { container } = render(
      <Media src="https://api.example.com/storage/a.jpg" alt="a" ratio="1/1" sizes="100vw" />,
    )
    expect(container.querySelector('img')?.getAttribute('src')).toMatch(/^\/_next\/image\?url=/)
  })

  it('loads a picture from any other https host as is, instead of a broken optimizer link', () => {
    process.env.NEXT_PUBLIC_IMAGE_HOSTS = 'api.example.com'
    const { container } = render(<Media src="https://cdn.elsewhere.com/b.jpg" alt="b" ratio="1/1" sizes="100vw" />)
    expect(container.querySelector('img')?.getAttribute('src')).toBe('https://cdn.elsewhere.com/b.jpg')
  })
})
