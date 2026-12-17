import { render as draw, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ProductEntity, PublicStore } from '@/core'
import { demo } from '../test/fixtures'
import { copy } from '../copy'
import { ReviewsBlock } from './reviews-summary'

const t = copy.ar
const RATING = { average: 4.3, count: 23, breakdown: { 1: 1, 2: 1, 3: 2, 4: 5, 5: 14 } }
const product = (over: Partial<ProductEntity> = {}) => ({ ...(demo.productRender().entity as unknown as ProductEntity), rating: RATING, ...over })
const store = (over: Partial<PublicStore['reviews']> = {}) => {
  const s = demo.store()
  return { ...s, reviews: { ...s.reviews, ...over } }
}
const browser = { apiUrl: 'https://api.test', store: 'demo', deviceId: null }

describe('the reviews summary', () => {
  it('draws summary and bars from product.rating', () => {
    const { container } = draw(<ReviewsBlock product={product()} store={store()} locale="ar" browser={browser} />)
    const block = screen.getByRole('region', { name: t.reviewsTitle })
    expect(within(block).getByText('4.3')).toBeInTheDocument()
    expect(within(block).getByRole('img', { name: t.ratingLabel(4.3, 23) })).toBeInTheDocument()
    expect(within(block).getByText(t.outOf5(23))).toBeInTheDocument()
    const bars = container.querySelectorAll<HTMLButtonElement>('button[data-rating]')
    expect([...bars].map((b) => b.dataset.rating)).toEqual(['5', '4', '3', '2', '1'])
    expect(bars[0]).toBeDisabled()
    expect(bars[0]).toHaveAccessibleName(t.barLabel(5, 14))
    const fill = bars[0]!.querySelector<HTMLElement>('[data-bar]')!
    expect(parseFloat(fill.style.width)).toBeCloseTo((14 / 23) * 100, 2)
    expect(within(block).getByText(t.verifiedNote)).toBeInTheDocument()
    expect(container.querySelector('[data-reviews-list]')).not.toBeNull()
  })

  it('no verified note when the store lets anyone review', () => {
    draw(<ReviewsBlock product={product()} store={store({ verified_only: false })} locale="ar" browser={browser} />)
    expect(screen.queryByText(t.verifiedNote)).toBeNull()
  })

  it('empty state for count 0 has no list mount', () => {
    const { container } = draw(
      <ReviewsBlock product={product({ rating: { average: 0, count: 0, breakdown: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } } })} store={store()} locale="ar" browser={browser} />,
    )
    expect(screen.getByText(t.noReviewsYet)).toBeInTheDocument()
    expect(screen.getByText(t.beFirstLead)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: t.beFirst })).toHaveAttribute('href', '/account')
    expect(container.querySelector('[data-reviews-list]')).toBeNull()
    expect(container.querySelector('button[data-rating]')).toBeNull()
  })

  it('nothing when reviews are off', () => {
    const { container } = draw(<ReviewsBlock product={product()} store={store({ enabled: false })} locale="ar" browser={browser} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('nothing when rating_status is disabled', () => {
    const { container } = draw(<ReviewsBlock product={product({ rating_status: 'disabled', rating: null })} store={store()} locale="ar" browser={browser} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('the write link goes to /account without JS', () => {
    draw(<ReviewsBlock product={product()} store={store()} locale="en" browser={browser} />)
    expect(screen.getByRole('link', { name: copy.en.writeReview })).toHaveAttribute('href', '/en/account')
  })
})
