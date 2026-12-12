import { discountPercent, localizedHref, type Locale, type StorefrontProduct } from '@souqly/core'
import { Badge } from './badge'
import { Media } from './media'
import { Price } from './price'

const copy = {
  ar: { off: (n: number) => `خصم ${n}%`, rating: (avg: number, count: number) => `تقييم ${avg} من 5، ${count} تقييم` },
  en: { off: (n: number) => `${n}% off`, rating: (avg: number, count: number) => `Rated ${avg} out of 5, ${count} reviews` },
}

export function ProductCard({ product, locale, priority }: { product: StorefrontProduct; locale: Locale; priority?: boolean }) {
  const t = copy[locale]
  const off = discountPercent(product.price.amount, product.price.compare_at_amount)
  const href = localizedHref(locale, `/products/${product.slug}`)
  const rating = product.rating_status === 'enabled' && product.rating && product.rating.count > 0 ? product.rating : null

  return (
    <article className="nsm:group nsm:flex nsm:flex-col nsm:gap-2.5">
      <div className="nsm:relative nsm:overflow-hidden nsm:rounded-theme-l nsm:border nsm:border-line nsm:bg-surface">
        <Media
          src={product.images[0]}
          alt={product.name}
          ratio="4/5"
          sizes="(min-width: 52rem) 25vw, 50vw"
          priority={priority}
          className="nsm:transition-transform nsm:duration-300 nsm:group-hover:scale-[1.03]"
        />
        {off ? <Badge className="nsm:absolute nsm:start-3 nsm:top-3">{t.off(off)}</Badge> : null}
      </div>
      {product.category ? <div className="nsm:text-[13px] nsm:text-muted">{product.category.name}</div> : null}
      <h3 className="nsm:text-[17px] nsm:font-medium nsm:leading-snug">
        <a href={href} className="nsm:hover:text-primary">
          {product.name}
        </a>
      </h3>
      {rating ? (
        <div className="nsm:flex nsm:items-center nsm:gap-1 nsm:text-sm" aria-label={t.rating(rating.average, rating.count)} role="img">
          <span aria-hidden="true" className="nsm:text-accent">★</span>
          <span aria-hidden="true">{rating.average}</span>
          <span aria-hidden="true" className="nsm:text-muted">({rating.count})</span>
        </div>
      ) : null}
      <Price amount={product.price.amount} compareAt={product.price.compare_at_amount} currency={product.price.currency} locale={locale} />
    </article>
  )
}
