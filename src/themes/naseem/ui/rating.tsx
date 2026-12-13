import type { ProductEntity } from '@/core'

interface RatingProps {
  product: Pick<ProductEntity, 'rating_status' | 'rating'>
  labels: { noReviews: string; ratingShort: (a: number, n: number) => string; ratingLabel: (a: number, n: number) => string }
}

/** Stars and "4.5 (12)": nothing when the store takes no reviews, "no reviews yet" when there are none. */
export function Rating({ product, labels }: RatingProps) {
  if (product.rating_status !== 'enabled' || !product.rating) return null
  const { average, count } = product.rating
  if (count === 0) return <p className="nsm:text-sm nsm:text-muted">{labels.noReviews}</p>
  const full = Math.round(average)
  return (
    <div role="img" aria-label={labels.ratingLabel(average, count)} className="nsm:flex nsm:items-center nsm:gap-2 nsm:text-sm">
      <span aria-hidden="true" className="nsm:tracking-wider nsm:text-accent-text">
        {'★'.repeat(full)}
        <span className="nsm:text-line">{'★'.repeat(5 - full)}</span>
      </span>
      <span aria-hidden="true">{labels.ratingShort(average, count)}</span>
    </div>
  )
}
