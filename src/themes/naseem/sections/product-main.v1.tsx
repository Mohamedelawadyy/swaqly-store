import {
  discountPercent,
  formatMoney,
  isProductEntity,
  isServices,
  localizedHref,
  type ProductEntity,
  type SectionProps,
  type StorefrontRender,
} from '@/core'
import { sanitizeRichText } from '@/core/shared/rich-text'
import { copy } from '../copy'
import { optionGroups, purchaseState, type PurchaseState } from '../rules/purchase'
import { AddToCart } from '../ui/add-to-cart'
import { Badge } from '../ui/badge'
import { Container } from '../ui/container'
import { Gallery } from '../ui/gallery'
import { OptionPicker } from '../ui/option-picker'
import { Price } from '../ui/price'
import { QuantityStepper } from '../ui/quantity-stepper'
import { ShareButton } from '../ui/share-button'
import { VariantPrice } from '../ui/variant-price'
import { ProductSpecs, productSpecs } from '../ui/product-specs'
import { LinkedCard } from '../ui/product-card'
import { ProductInputs } from '../ui/product-inputs'
import { ProductOffers } from '../ui/product-offers'
import { SizeGuide } from '../ui/size-guide'
import { RentalPicker } from '../ui/rental-picker'
import { SectionHeader } from '../ui/section-header'
import { Rating } from '../ui/rating'
import { RichText } from '../ui/rich-text'

type Settings = { show_share?: boolean; show_quantity?: boolean }

/** The product page's form: the radios and quantity live in it, and the client islands find it by this id. */
export const PRODUCT_FORM_ID = 'nsm-product-form'

/** What blocks the button, in the shopper's words; null when it can be bought. */
function blockedReason(state: PurchaseState, t: (typeof copy)['ar']): string | null {
  if (state === 'sold_out') return t.soldOut
  if (state === 'blocked') return t.unavailable
  if (state === 'sold_out_today') return t.soldOutToday
  return null
}

const optionKeys = (product: ProductEntity) => optionGroups(product.variants).map((g) => g.key)

function ProductPrice({ product, locale }: { product: ProductEntity; locale: 'ar' | 'en' }) {
  const t = copy[locale]
  const { currency } = product.price
  const prices = product.variants.map((v) => v.price_amount)
  const varies = prices.length > 1 && Math.min(...prices) !== Math.max(...prices)
  const off = varies ? null : discountPercent(product.price.amount, product.price.compare_at_amount)
  return (
    <div className="nsm:flex nsm:items-center nsm:gap-3">
      <div data-nsm-price="">
        <VariantPrice
          formId={PRODUCT_FORM_ID}
          variants={product.variants}
          optionKeys={optionKeys(product)}
          currency={currency}
          locale={locale}
        >
          {varies ? (
            <b className="nsm:text-lg">{t.from(formatMoney(Math.min(...prices), currency, locale))}</b>
          ) : (
            <Price
              amount={product.price.amount}
              compareAt={product.price.compare_at_amount}
              currency={currency}
              locale={locale}
            />
          )}
        </VariantPrice>
      </div>
      {off ? <Badge>{`-${off}%`}</Badge> : null}
    </div>
  )
}

/** Sanitized markup with no text reads as nothing to the shopper (the sanitizer keeps no images). */
const emptyHtml = (html: string) => html.replace(/<[^>]*>/g, '').replace(/&nbsp;|&#160;/g, ' ').trim() === ''

/** The description ready to draw, or null when there is nothing to show (so no heading over nothing). */
function description(product: ProductEntity, locale: 'ar' | 'en') {
  const text = product.description?.trim()
  if (!text) return null
  if (product.description_format === 'html') {
    const html = sanitizeRichText(text, locale)
    return emptyHtml(html) ? null : <RichText sanitizedHtml={html} />
  }
  return (
    <div className="nsm:flex nsm:flex-col nsm:gap-3 nsm:leading-relaxed">
      {text.split(/\n\s*\n/).map((para, i) => (
        <p key={i} className="nsm:whitespace-pre-line">
          {para}
        </p>
      ))}
    </div>
  )
}

/** The product page's main part, drawn on the server: gallery, name, price, rating, the form, details and description. */
export function ProductMainV1({ section, store, locale, entity, browser }: SectionProps<Settings>) {
  // Widened first: curated's product member of entity is never (see live-extensions).
  const product: StorefrontRender['entity'] | ProductEntity | undefined = entity
  if (!isProductEntity(product)) return null
  const t = copy[locale]
  const state = purchaseState(product)
  const reason = blockedReason(state, t)
  const specs = productSpecs(product, store.product_fields, t)
  // A rental (business-types §74.2): a stretch of days instead of a quantity, priced by the backend's quote.
  const rental = product.booking?.state === 'bookable' && product.booking.rental ? product.booking.rental : null
  // A bookable service (business-types §66.2): a time instead of a quantity. The backend always sends booking, so a
  // product of a services store with no booking set up reads not_bookable and goes in the cart like any other (the
  // header then shows the cart link once it holds something). Only an answer with no booking at all (the dev data)
  // books every product of a services store.
  const booking = !rental && (product.booking?.state === 'bookable' || (isServices(store) && !product.booking))
  const showQuantity = section.settings.show_quantity !== false && !booking && !rental
  const about = description(product, locale)
  // The store's linked products (on sale and in stock only); empty lists draw nothing.
  const links = product.linked_products
  const linked =
    links?.state === 'listed'
      ? [
          { key: 'bought-together', title: t.boughtTogether, cards: links.frequently_bought_together },
          { key: 'related', title: t.related, cards: links.related },
        ].filter((group) => group.cards.length > 0)
      : []
  // Plain data only: these props cross into client code.
  // The store's most of one product or option per order (reply §1.6), never above a line's 99.
  const storeLimit = store.order_protection?.max_quantity_per_item ?? 0
  const maxQuantity = storeLimit > 0 ? Math.min(99, storeLimit) : 99
  const buy = {
    formId: PRODUCT_FORM_ID,
    productId: product.id,
    variants: product.variants.map(({ id, options, in_stock }) => ({ id, options, in_stock })),
    optionKeys: optionKeys(product),
    optionNames: t.optionNames,
    inputs: product.input_fields.map(({ key, kind }) => ({ key, kind })),
    book: booking ? { href: localizedHref(locale, '/book'), from: product.slug } : undefined,
    labels: { add: booking ? t.bookTime : t.addToCart, added: t.added, pickOption: t.pickOption, cantSave: t.cantSave, unavailableChoice: t.unavailableChoice, full: t.full, answer: t.inputAnswer, limit: t.limit, limitAdded: t.limitAdded },
  }

  return (
    <section className="nsm:py-6 nsm:md:py-10">
      <Container className="nsm:grid nsm:gap-8 nsm:nav:grid-cols-2 nsm:nav:gap-12">
        <Gallery images={product.images} name={product.name} labels={t} />

        <div className="nsm:flex nsm:flex-col nsm:gap-5">
          <div className="nsm:flex nsm:flex-col nsm:gap-2">
            {product.category ? (
              <a
                href={localizedHref(locale, `/categories/${product.category.slug}`)}
                className="nsm:w-fit nsm:rounded-full nsm:border nsm:border-line/60 nsm:bg-surface nsm:px-3 nsm:py-1 nsm:text-sm nsm:text-muted nsm:shadow-soft nsm:transition nsm:hover:border-primary nsm:hover:text-primary"
              >
                {product.category.name}
              </a>
            ) : null}
            {product.brand?.name ? <p className="nsm:text-sm nsm:font-bold nsm:text-accent-text">{product.brand.name}</p> : null}
            <h1 className="nsm:text-2xl nsm:font-bold nsm:leading-snug nsm:tracking-tight nsm:text-balance nsm:md:text-4xl">{product.name}</h1>
            <Rating product={product} labels={t} />
          </div>

          <div className="nsm:rounded-theme-l nsm:border nsm:border-line/60 nsm:bg-brand-soft nsm:px-5 nsm:py-4 nsm:shadow-soft">
            <ProductPrice product={product} locale={locale} />
            {/* A daily menu's portions for the store's today (0 shows on the button instead). */}
            {typeof product.today_left === 'number' && product.today_left > 0 && !reason ? (
              <p className="nsm:mt-2 nsm:text-sm nsm:font-bold nsm:text-accent-text">{t.leftToday(product.today_left)}</p>
            ) : null}
          </div>

          {product.offers_state === 'listed' ? (
            <ProductOffers offers={product.offers} currency={product.price.currency} locale={locale} timeZone={store.timezone} />
          ) : null}

          <form id={PRODUCT_FORM_ID} className="nsm:flex nsm:flex-col nsm:gap-5 nsm:rounded-theme-l nsm:border nsm:border-line/60 nsm:bg-surface nsm:p-5 nsm:shadow-card">
            <input type="hidden" name="product_id" value={product.id} />
            <OptionPicker groups={optionGroups(product.variants)} names={t.optionNames} soldOut={t.soldOutOption} />
            {product.size_chart_state === 'set' && product.size_chart !== 'none' ? (
              <SizeGuide chart={product.size_chart} labels={{ sizeGuide: t.sizeGuide, unit: t.sizeUnit }} />
            ) : null}
            <ProductInputs fields={product.input_fields} currency={product.price.currency} locale={locale} />
            {showQuantity && !reason ? (
              <div className="nsm:flex nsm:items-center nsm:gap-3">
                <label className="nsm:flex nsm:items-center nsm:gap-3 nsm:text-sm nsm:font-bold">
                  {t.quantity}
                  <input
                    type="number"
                    name="quantity"
                    min={1}
                    max={maxQuantity}
                    defaultValue={1}
                    inputMode="numeric"
                    className="nsm:h-11 nsm:w-20 nsm:rounded-theme nsm:border nsm:border-line nsm:bg-bg nsm:text-center nsm:shadow-[inset_0_1px_2px_color-mix(in_oklab,var(--ink)_8%,transparent)] nsm:transition nsm:focus:border-primary nsm:focus:ring-4 nsm:focus:ring-primary/15 nsm:focus:outline-none"
                  />
                </label>
                <QuantityStepper formId={PRODUCT_FORM_ID} max={maxQuantity} labels={{ increase: t.increase, decrease: t.decrease }} />
              </div>
            ) : null}
            {rental && !reason ? (
              browser ? (
                <RentalPicker
                  browser={browser}
                  locale={locale}
                  formId={PRODUCT_FORM_ID}
                  productId={product.id}
                  slug={product.slug}
                  variants={buy.variants}
                  optionKeys={buy.optionKeys}
                  optionNames={t.optionNames}
                  terms={rental}
                  currency={product.price.currency}
                  timeZone={store.timezone ?? 'Africa/Cairo'}
                  bookHref={localizedHref(locale, '/book')}
                  labels={t.rental}
                />
              ) : null
            ) : reason ? (
              <button
                type="button"
                disabled
                className="nsm:min-h-12 nsm:cursor-not-allowed nsm:rounded-theme nsm:bg-soft-2 nsm:px-7 nsm:font-bold nsm:text-muted"
              >
                {reason}
              </button>
            ) : (
              <AddToCart {...buy} />
            )}
          </form>
          {section.settings.show_share !== false ? (
            <ShareButton title={product.name} labels={{ share: t.share, linkCopied: t.linkCopied }} />
          ) : null}

          {specs.length > 0 ? (
            <section
              aria-labelledby="nsm-specs"
              className="nsm:flex nsm:flex-col nsm:gap-3 nsm:rounded-theme-l nsm:border nsm:border-line/60 nsm:bg-surface nsm:p-5 nsm:shadow-soft"
            >
              <h2 id="nsm-specs" className="nsm:flex nsm:items-center nsm:gap-2.5 nsm:font-bold">
                <span aria-hidden="true" className="nsm:h-5 nsm:w-1 nsm:rounded-full nsm:bg-brand" />
                {t.specs}
              </h2>
              <ProductSpecs specs={specs} />
            </section>
          ) : null}

          {about ? (
            <section
              aria-labelledby="nsm-description"
              className="nsm:flex nsm:flex-col nsm:gap-3 nsm:rounded-theme-l nsm:border nsm:border-line/60 nsm:bg-surface nsm:p-5 nsm:shadow-soft"
            >
              <h2 id="nsm-description" className="nsm:flex nsm:items-center nsm:gap-2.5 nsm:font-bold">
                <span aria-hidden="true" className="nsm:h-5 nsm:w-1 nsm:rounded-full nsm:bg-brand" />
                {t.description}
              </h2>
              {about}
            </section>
          ) : null}
        </div>
      </Container>
      {linked.map(({ key, title, cards }) => (
        <section key={key} aria-labelledby={`nsm-${key}`} className="nsm:pt-12">
          <Container>
            <SectionHeader id={`nsm-${key}`} title={title} />
            <div className="nsm:grid nsm:grid-cols-2 nsm:gap-x-4 nsm:gap-y-8 nsm:md:grid-cols-4 nsm:md:gap-5">
              {cards.map((card) => (
                <LinkedCard key={card.id} card={card} locale={locale} quickAdd={!booking} />
              ))}
            </div>
          </Container>
        </section>
      ))}
      {reason ? null : (
        // Phones: the price and button stay in reach. It adds through the same form; theme.css keeps the page's end clear of it.
        <div
          data-nsm-sticky-buy=""
          className="nsm:fixed nsm:inset-x-0 nsm:bottom-0 nsm:z-20 nsm:flex nsm:items-end nsm:gap-4 nsm:rounded-t-theme-l nsm:border-t nsm:border-line/60 nsm:bg-surface/90 nsm:px-5 nsm:py-3 nsm:shadow-[0_-10px_30px_-12px_color-mix(in_oklab,var(--primary)_35%,transparent)] nsm:backdrop-blur-xl nsm:nav:hidden"
        >
          <div className="nsm:pb-3">
            <ProductPrice product={product} locale={locale} />
          </div>
          <div className="nsm:flex-1">
            {rental ? (
              <a
                href="#nsm-rental"
                className="nsm:inline-flex nsm:min-h-12 nsm:w-full nsm:items-center nsm:justify-center nsm:rounded-theme nsm:bg-brand nsm:px-7 nsm:font-bold nsm:text-on-primary"
              >
                {t.rentalPick}
              </a>
            ) : (
              <AddToCart {...buy} compact />
            )}
          </div>
        </div>
      )}
    </section>
  )
}
