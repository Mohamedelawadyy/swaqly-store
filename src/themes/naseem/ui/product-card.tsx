import type { Locale, StorefrontProduct } from '@/core'
import type { LinkedProductCard } from '@/core/contract/curated'
import { discountPercent } from '@/core/modules/catalog/catalog.rules'
import { localizedHref } from '@/core/shared/i18n'
import { Badge } from './badge'
import { cn } from './cn'
import { Media } from './media'
import { Price } from './price'
import { QuickAdd } from './quick-add'
import { canQuickAdd, soldOutToday } from '../rules/purchase'

const copy = {
  ar: {
    add: (name: string) => `أضف ${name} للسلة`,
    added: 'اتضافت للسلة',
    cantSave: 'مقدرناش نحفظ السلة في المتصفح',
    full: 'عندك أقصى كمية من المنتج ده في السلة (99)',
    limit: 'المتجر بيبيع لحد {n} من ده في الطلب الواحد',
    soldOut: 'نفدت الكمية',
    soldOutToday: 'خلص النهارده',
    off: (n: number) => `خصم ${n}%`,
    rating: (avg: number, count: number) => `تقييم ${avg} من 5، ${count} تقييم`,
  },
  en: {
    add: (name: string) => `Add ${name} to cart`,
    added: 'Added to cart',
    cantSave: "Couldn't save the cart in this browser",
    full: 'Your cart already has the most of this you can add (99)',
    limit: 'The store sells up to {n} of this per order',
    soldOut: 'Sold out',
    soldOutToday: 'Sold out today',
    off: (n: number) => `${n}% off`,
    rating: (avg: number, count: number) => `Rated ${avg} out of 5, ${count} reviews`,
  },
}

/** What a card draws: a full product (ProductCard) or a linked product (LinkedCard) both come down to this. */
type CardView = {
  id: string
  slug: string
  name: string
  image: string | null | undefined
  price: { amount: number; compare_at_amount: number | null; currency: string }
  inStock: boolean
  /** A daily menu's portions ran out for today (today_left 0). */
  soldOutToday: boolean
  category: string | null
  rating: { average: number; count: number } | null
  /** Nothing to choose: the «+» adds one. */
  quickAddable: boolean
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
  const rating =
    product.rating_status === 'enabled' && product.rating && product.rating.count > 0 ? product.rating : null
  const view: CardView = {
    id: product.id,
    slug: product.slug,
    name: product.name,
    image: product.images[0],
    price: product.price,
    inStock: product.in_stock,
    soldOutToday: soldOutToday(product),
    category: product.category?.name ?? null,
    rating,
    quickAddable: quickAdd && canQuickAdd(product),
  }
  return <CardBody view={view} locale={locale} priority={priority} />
}

/**
 * A product the store links to the one on the page (linked_products): on sale and in stock. purchase simple goes in with
 * the «+»; has_variants opens its page to choose.
 */
export function LinkedCard({ card, locale, quickAdd = true }: { card: LinkedProductCard; locale: Locale; quickAdd?: boolean }) {
  const view: CardView = {
    id: card.id,
    slug: card.slug,
    name: card.name ?? '',
    image: card.image,
    price: card.price,
    inStock: true,
    soldOutToday: false,
    category: null,
    rating: null,
    quickAddable: quickAdd && card.purchase === 'simple',
  }
  return <CardBody view={view} locale={locale} />
}

function CardBody({ view, locale, priority }: { view: CardView; locale: Locale; priority?: boolean }) {
  const t = copy[locale]
  const off = discountPercent(view.price.amount, view.price.compare_at_amount)
  const href = localizedHref(locale, `/products/${view.slug}`)

  return (
    <article className="nsm:group nsm:relative nsm:flex nsm:flex-col nsm:gap-2 nsm:rounded-theme-l nsm:border nsm:border-line/60 nsm:bg-surface nsm:p-2 nsm:pb-4 nsm:shadow-soft nsm:transition nsm:duration-300 nsm:hover:border-primary/30 nsm:hover:shadow-lift nsm:motion-safe:hover:-translate-y-1">
      <div className="nsm:relative nsm:mb-1 nsm:overflow-hidden nsm:rounded-theme nsm:bg-soft">
        <Media
          src={view.image ?? undefined}
          alt={view.name}
          ratio="4/5"
          sizes="(min-width: 52rem) 25vw, 50vw"
          priority={priority}
          className={cn(
            'nsm:transition-transform nsm:duration-300 nsm:group-hover:scale-[1.03]',
            (!view.inStock || view.soldOutToday) && 'nsm:opacity-60 nsm:grayscale-[.6]',
          )}
        />
        <div className="nsm:absolute nsm:start-3 nsm:top-3 nsm:flex nsm:flex-col nsm:items-start nsm:gap-1.5">
          {off ? <Badge className="nsm:shadow-soft">{t.off(off)}</Badge> : null}
          {view.inStock && !view.soldOutToday ? null : (
            <span className="nsm:rounded-full nsm:bg-ink nsm:px-2.5 nsm:py-1 nsm:text-xs nsm:font-semibold nsm:text-bg nsm:shadow-soft">
              {view.inStock ? t.soldOutToday : t.soldOut}
            </span>
          )}
        </div>
        {view.quickAddable ? (
          <QuickAdd
            productId={view.id}
            labels={{ add: t.add(view.name), added: t.added, cantSave: t.cantSave, full: t.full, limit: t.limit }}
          />
        ) : null}
      </div>
      {view.category ? (
        <div className="nsm:px-1.5 nsm:text-[13px] nsm:text-muted">{view.category}</div>
      ) : null}
      <h3 className="nsm:px-1.5 nsm:text-[17px] nsm:font-medium nsm:leading-snug">
        {/* The link covers the whole card (after:inset-0), so the card is one big target. */}
        <a
          href={href}
          className="nsm:after:absolute nsm:after:inset-0 nsm:after:rounded-theme-l nsm:hover:text-primary"
        >
          {view.name}
        </a>
      </h3>
      {view.rating ? (
        <div
          className="nsm:flex nsm:items-center nsm:gap-1 nsm:px-1.5 nsm:text-sm"
          aria-label={t.rating(view.rating.average, view.rating.count)}
          role="img"
        >
          <span aria-hidden="true" className="nsm:text-accent">
            ★
          </span>
          <span aria-hidden="true">{view.rating.average}</span>
          <span aria-hidden="true" className="nsm:text-muted">
            ({view.rating.count})
          </span>
        </div>
      ) : null}
      <div className="nsm:mt-auto nsm:px-1.5">
        <Price
          amount={view.price.amount}
          compareAt={view.price.compare_at_amount}
          currency={view.price.currency}
          locale={locale}
        />
      </div>
    </article>
  )
}
