import { discountPercent, formatMoney, isProductEntity, localizedHref, type ProductEntity, type SectionProps, type StorefrontRender } from '@/core'
import { sanitizeRichText } from '@/core/shared/rich-text'
import { copy } from '../copy'
import { optionGroups, purchaseState, type PurchaseState } from '../rules/purchase'
import { Badge } from '../ui/badge'
import { Container } from '../ui/container'
import { Gallery } from '../ui/gallery'
import { OptionPicker } from '../ui/option-picker'
import { Price } from '../ui/price'
import { ProductSpecs, productSpecs } from '../ui/product-specs'
import { Rating } from '../ui/rating'
import { RichText } from '../ui/rich-text'

type Settings = { show_share?: boolean; show_quantity?: boolean }

/** The product page's form: the radios and quantity live in it, and the client islands find it by this id. */
export const PRODUCT_FORM_ID = 'nsm-product-form'

/** What blocks the button, in the shopper's words; null when it can be bought. */
function blockedReason(state: PurchaseState, t: (typeof copy)['ar']): string | null {
  if (state === 'sold_out') return t.soldOut
  if (state === 'blocked') return t.unavailable
  if (state === 'needs_input') return t.needsInput
  return null
}

function ProductPrice({ product, locale }: { product: ProductEntity; locale: 'ar' | 'en' }) {
  const t = copy[locale]
  const { currency } = product.price
  const prices = product.variants.map((v) => v.price_amount)
  const varies = prices.length > 1 && Math.min(...prices) !== Math.max(...prices)
  const off = varies ? null : discountPercent(product.price.amount, product.price.compare_at_amount)
  return (
    <div className="nsm:flex nsm:items-center nsm:gap-3">
      <div data-nsm-price="">
        {varies ? (
          <b className="nsm:text-lg">{t.from(formatMoney(Math.min(...prices), currency, locale))}</b>
        ) : (
          <Price amount={product.price.amount} compareAt={product.price.compare_at_amount} currency={currency} locale={locale} />
        )}
      </div>
      {off ? <Badge>{`-${off}%`}</Badge> : null}
    </div>
  )
}

function Description({ product, locale }: { product: ProductEntity; locale: 'ar' | 'en' }) {
  const text = product.description?.trim()
  if (!text) return null
  if (product.description_format === 'html') return <RichText sanitizedHtml={sanitizeRichText(text, locale)} />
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
export function ProductMainV1({ section, store, locale, entity }: SectionProps<Settings>) {
  // Widened first: curated's product member of entity is never (see live-extensions).
  const product: StorefrontRender['entity'] | ProductEntity | undefined = entity
  if (!isProductEntity(product)) return null
  const t = copy[locale]
  const state = purchaseState(product)
  const reason = blockedReason(state, t)
  const specs = productSpecs(product, store.product_fields, t)
  const showQuantity = section.settings.show_quantity !== false

  return (
    <section className="nsm:py-6 nsm:md:py-10">
      <Container className="nsm:grid nsm:gap-8 nsm:nav:grid-cols-2 nsm:nav:gap-12">
        <Gallery images={product.images} name={product.name} labels={t} />

        <div className="nsm:flex nsm:flex-col nsm:gap-5">
          <div className="nsm:flex nsm:flex-col nsm:gap-2">
            {product.category ? (
              <a href={localizedHref(locale, `/categories/${product.category.slug}`)} className="nsm:text-sm nsm:text-muted nsm:hover:text-primary">
                {product.category.name}
              </a>
            ) : null}
            {product.brand ? <p className="nsm:text-sm nsm:font-bold nsm:text-accent-text">{product.brand}</p> : null}
            <h1 className="nsm:text-2xl nsm:font-bold nsm:leading-snug nsm:md:text-3xl">{product.name}</h1>
            <Rating product={product} labels={t} />
          </div>

          <ProductPrice product={product} locale={locale} />

          <form id={PRODUCT_FORM_ID} className="nsm:flex nsm:flex-col nsm:gap-5">
            <input type="hidden" name="product_id" value={product.id} />
            <OptionPicker groups={optionGroups(product.variants)} names={t.optionNames} soldOut={t.soldOutOption} />
            {showQuantity && !reason ? (
              <label className="nsm:flex nsm:items-center nsm:gap-3 nsm:text-sm nsm:font-bold">
                {t.quantity}
                <input
                  type="number"
                  name="quantity"
                  min={1}
                  max={99}
                  defaultValue={1}
                  inputMode="numeric"
                  className="nsm:h-11 nsm:w-20 nsm:rounded-theme nsm:border-[1.5px] nsm:border-line nsm:bg-surface nsm:text-center"
                />
              </label>
            ) : null}
            {reason ? (
              <button
                type="button"
                disabled
                className="nsm:min-h-12 nsm:cursor-not-allowed nsm:rounded-theme nsm:bg-soft-2 nsm:px-7 nsm:font-bold nsm:text-muted"
              >
                {reason}
              </button>
            ) : (
              <div data-nsm-buy="" />
            )}
          </form>

          {specs.length > 0 ? (
            <section aria-labelledby="nsm-specs" className="nsm:flex nsm:flex-col nsm:gap-3 nsm:border-t nsm:border-line nsm:pt-5">
              <h2 id="nsm-specs" className="nsm:font-bold">
                {t.specs}
              </h2>
              <ProductSpecs specs={specs} />
            </section>
          ) : null}

          {product.description?.trim() ? (
            <section aria-labelledby="nsm-description" className="nsm:flex nsm:flex-col nsm:gap-3 nsm:border-t nsm:border-line nsm:pt-5">
              <h2 id="nsm-description" className="nsm:font-bold">
                {t.description}
              </h2>
              <Description product={product} locale={locale} />
            </section>
          ) : null}
        </div>
      </Container>
    </section>
  )
}
