import type { ProductEntity, PublicStore, TemplateProps } from '@/core'
import { localizedHref, type Locale } from '@/core/shared/i18n'
import { copy } from '../copy'
import { Container } from './container'
import { ReviewsIsland } from './reviews-island'
import { WriteReviewLink } from './write-review-link'

/*
 * The reviews block of the product page (spec 2026-12-17 product reviews §4.1): drawn on the server from the product's
 * own numbers, so it shows at once and never moves the page. The list itself loads later into [data-reviews-list].
 */

type Props = {
  product: ProductEntity
  store: PublicStore
  locale: Locale
  browser?: TemplateProps['browser']
}

/** Room kept for the list before it loads, so nothing below it jumps. */
const LIST_HEIGHT = 480
const STARS = [5, 4, 3, 2, 1] as const

export function ReviewsBlock({ product, store, locale, browser }: Props) {
  const rating = product.rating
  if (store.reviews?.enabled !== true || product.rating_status !== 'enabled' || !rating) return null
  const t = copy[locale]
  const write = localizedHref(locale, '/account')
  const writeLink = (label: string, solid: boolean) => {
    const className = solid
      ? 'nsm:inline-flex nsm:items-center nsm:rounded-full nsm:bg-primary nsm:px-5 nsm:py-2.5 nsm:text-sm nsm:font-bold nsm:text-on-primary nsm:transition nsm:hover:shadow-soft'
      : 'nsm:shrink-0 nsm:rounded-full nsm:bg-soft nsm:px-4 nsm:py-2 nsm:text-sm nsm:font-bold nsm:text-primary nsm:transition nsm:hover:shadow-soft'
    return browser ? (
      <WriteReviewLink browser={browser} locale={locale} productId={product.id} className={className} labels={{ findingOrder: t.findingOrder, identityNeeded: t.identityNeeded, signInToReview: t.signInToReview, signIn: t.signIn }}>
        {label}
      </WriteReviewLink>
    ) : (
      <a href={write} className={className}>
        {label}
      </a>
    )
  }
  const full = Math.round(rating.average)

  return (
    <section id="reviews" aria-labelledby="nsm-reviews-title" className="nsm:py-6 nsm:md:py-10">
      <Container>
        <div className="nsm:mb-6 nsm:flex nsm:items-end nsm:justify-between nsm:gap-4">
          <h2 id="nsm-reviews-title" className="nsm:text-[26px] nsm:font-bold nsm:leading-tight nsm:md:text-3xl">
            {t.reviewsTitle}
          </h2>
          {rating.count > 0 ? writeLink(t.writeReview, false) : null}
        </div>

        {rating.count === 0 ? (
          <div className="nsm:rounded-2xl nsm:border nsm:border-line nsm:bg-surface nsm:p-6 nsm:text-center">
            <p className="nsm:text-lg nsm:font-bold">{t.noReviewsYet}</p>
            <p className="nsm:mt-1 nsm:mb-4 nsm:text-sm nsm:text-muted">{t.beFirstLead}</p>
            {writeLink(t.beFirst, true)}
          </div>
        ) : (
          <div className="nsm:grid nsm:gap-8 nsm:nav:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] nsm:nav:gap-12">
            <div className="nsm:flex nsm:flex-col nsm:gap-4">
              <div className="nsm:flex nsm:items-center nsm:gap-4">
                <b className="nsm:text-5xl nsm:font-bold nsm:leading-none">{rating.average.toFixed(1)}</b>
                <div className="nsm:flex nsm:flex-col nsm:gap-1">
                  <span role="img" aria-label={t.ratingLabel(rating.average, rating.count)} className="nsm:text-lg nsm:tracking-wider nsm:text-accent-text">
                    <span aria-hidden="true">
                      {'★'.repeat(full)}
                      <span className="nsm:text-line">{'★'.repeat(5 - full)}</span>
                    </span>
                  </span>
                  <span className="nsm:text-sm nsm:text-muted">{t.outOf5(rating.count)}</span>
                </div>
              </div>
              <ul className="nsm:flex nsm:flex-col nsm:gap-1.5">
                {STARS.map((n) => {
                  const count = rating.breakdown[String(n) as keyof typeof rating.breakdown] ?? 0
                  return (
                    <li key={n}>
                      <button
                        type="button"
                        data-rating={n}
                        disabled
                        aria-label={t.barLabel(n, count)}
                        className="nsm:flex nsm:w-full nsm:items-center nsm:gap-2 nsm:rounded-md nsm:py-0.5 nsm:text-sm nsm:enabled:cursor-pointer nsm:enabled:hover:bg-soft nsm:aria-pressed:bg-soft nsm:aria-pressed:font-bold"
                      >
                        <span aria-hidden="true" className="nsm:w-8 nsm:shrink-0 nsm:text-start">
                          {n} ★
                        </span>
                        <span aria-hidden="true" className="nsm:h-2 nsm:flex-1 nsm:overflow-hidden nsm:rounded-full nsm:bg-soft-2">
                          <span data-bar className="nsm:block nsm:h-full nsm:rounded-full nsm:bg-accent" style={{ width: `${(count / rating.count) * 100}%` }} />
                        </span>
                        <span aria-hidden="true" className="nsm:w-8 nsm:shrink-0 nsm:text-end nsm:text-muted">
                          {count}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
              {store.reviews.verified_only ? <p className="nsm:text-xs nsm:text-muted">{t.verifiedNote}</p> : null}
            </div>
            <div data-reviews-list style={{ minHeight: LIST_HEIGHT }}>
              {browser ? (
                <ReviewsIsland
                  browser={browser}
                  locale={locale}
                  slug={product.slug}
                  productId={product.id}
                  storeName={store.name}
                  verifiedOnly={store.reviews.verified_only}
                />
              ) : null}
            </div>
          </div>
        )}
      </Container>
    </section>
  )
}
