import type { Locale, StorefrontProduct } from '@/core'
import { discountPercent } from '@/core/modules/catalog/catalog.rules'
import { localizedHref } from '@/core/shared/i18n'
import { Badge } from './badge'
import { cn } from './cn'
import { Media } from './media'
import { Price } from './price'
import { QuickAdd } from './quick-add'
import { canQuickAdd } from '../rules/purchase'

const copy = {
  ar: {
    add: (name: string) => `أضف ${name} للسلة`,
    added: 'اتضافت للسلة',
    cantSave: 'مقدرناش نحفظ السلة في المتصفح',
    full: 'عندك أقصى كمية من المنتج ده في السلة (99)',
    soldOut: 'نفدت الكمية',
    off: (n: number) => `خصم ${n}%`,
    rating: (avg: number, count: number) => `تقييم ${avg} من 5، ${count} تقييم`,
  },
  en: {
    add: (name: string) => `Add ${name} to cart`,
    added: 'Added to cart',
    cantSave: "Couldn't save the cart in this browser",
    full: 'Your cart already has the most of this you can add (99)',
    soldOut: 'Sold out',
    off: (n: number) => `${n}% off`,
    rating: (avg: number, count: number) => `Rated ${avg} out of 5, ${count} reviews`,
  },
}

export function ProductCard({
  product,
  locale,
  priority,
  quickAdd = true,
}: {
  product: StorefrontProduct
  locale: Locale
  priority?: boolean
  /** False in a services store, which books from the product page instead (spec 2026-12-22 services booking). */
  quickAdd?: boolean
}) {
  const t = copy[locale]
  const off = discountPercent(product.price.amount, product.price.compare_at_amount)
  const href = localizedHref(locale, `/products/${product.slug}`)
  const rating =
    product.rating_status === 'enabled' && product.rating && product.rating.count > 0 ? product.rating : null

  return (
    <article className="nsm:group nsm:relative nsm:flex nsm:flex-col nsm:gap-2 nsm:rounded-theme-l nsm:border nsm:border-line/60 nsm:bg-surface nsm:p-2 nsm:pb-4 nsm:shadow-soft nsm:transition nsm:duration-300 nsm:hover:border-primary/30 nsm:hover:shadow-lift nsm:motion-safe:hover:-translate-y-1">
      <div className="nsm:relative nsm:mb-1 nsm:overflow-hidden nsm:rounded-theme nsm:bg-soft">
        <Media
          src={product.images[0]}
          alt={product.name}
          ratio="4/5"
          sizes="(min-width: 52rem) 25vw, 50vw"
          priority={priority}
          className={cn(
            'nsm:transition-transform nsm:duration-300 nsm:group-hover:scale-[1.03]',
            !product.in_stock && 'nsm:opacity-60 nsm:grayscale-[.6]',
          )}
        />
        <div className="nsm:absolute nsm:start-3 nsm:top-3 nsm:flex nsm:flex-col nsm:items-start nsm:gap-1.5">
          {off ? <Badge className="nsm:shadow-soft">{t.off(off)}</Badge> : null}
          {product.in_stock ? null : (
            <span className="nsm:rounded-full nsm:bg-ink nsm:px-2.5 nsm:py-1 nsm:text-xs nsm:font-semibold nsm:text-bg nsm:shadow-soft">
              {t.soldOut}
            </span>
          )}
        </div>
        {quickAdd && canQuickAdd(product) ? (
          <QuickAdd
            productId={product.id}
            labels={{ add: t.add(product.name), added: t.added, cantSave: t.cantSave, full: t.full }}
          />
        ) : null}
      </div>
      {product.category ? (
        <div className="nsm:px-1.5 nsm:text-[13px] nsm:text-muted">{product.category.name}</div>
      ) : null}
      <h3 className="nsm:px-1.5 nsm:text-[17px] nsm:font-medium nsm:leading-snug">
        {/* The link covers the whole card (after:inset-0), so the card is one big target. */}
        <a
          href={href}
          className="nsm:after:absolute nsm:after:inset-0 nsm:after:rounded-theme-l nsm:hover:text-primary"
        >
          {product.name}
        </a>
      </h3>
      {rating ? (
        <div
          className="nsm:flex nsm:items-center nsm:gap-1 nsm:px-1.5 nsm:text-sm"
          aria-label={t.rating(rating.average, rating.count)}
          role="img"
        >
          <span aria-hidden="true" className="nsm:text-accent">
            ★
          </span>
          <span aria-hidden="true">{rating.average}</span>
          <span aria-hidden="true" className="nsm:text-muted">
            ({rating.count})
          </span>
        </div>
      ) : null}
      <div className="nsm:mt-auto nsm:px-1.5">
        <Price
          amount={product.price.amount}
          compareAt={product.price.compare_at_amount}
          currency={product.price.currency}
          locale={locale}
        />
      </div>
    </article>
  )
}
