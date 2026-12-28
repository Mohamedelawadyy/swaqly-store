import { formatMoney, localizedHref, type Locale } from '@/core'
import type { ProductOffer } from '@/core/contract/curated'
import { copy } from '../copy'

type Words = (typeof copy)['ar']

/**
 * The running offers this product is in (StorefrontProduct.offers, offers_state listed). Nothing to choose: the cart and
 * the checkout apply the best of them by themselves (backend reply 2026-12-25 §1.2), so this only says what they give.
 */
export function ProductOffers({
  offers,
  currency,
  locale,
  timeZone,
}: {
  offers: ProductOffer[]
  currency: string
  locale: Locale
  /** The store's clock, for the last day of an offer. */
  timeZone: string
}) {
  if (offers.length === 0) return null
  const t = copy[locale]
  const money = (minor: number) => formatMoney(minor, currency, locale)
  const day = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long', timeZone }).format(new Date(iso))
    } catch {
      return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long' }).format(new Date(iso))
    }
  }

  return (
    <section
      aria-labelledby="nsm-offers"
      className="nsm:flex nsm:flex-col nsm:gap-3 nsm:rounded-theme-l nsm:border nsm:border-dashed nsm:border-primary/40 nsm:bg-surface nsm:p-5"
    >
      <h2 id="nsm-offers" className="nsm:flex nsm:items-center nsm:gap-2.5 nsm:font-bold">
        <span aria-hidden="true" className="nsm:h-5 nsm:w-1 nsm:rounded-full nsm:bg-brand" />
        {t.offersTitle}
      </h2>
      <ul className="nsm:flex nsm:flex-col nsm:divide-y nsm:divide-line/60">
        {offers.map((offer) => {
          const terms = offerTerms(offer, t, money)
          const meta = [
            offer.ends_at ? t.offerUntil(day(offer.ends_at)) : null,
            offer.uses_left !== null ? t.offerUsesLeft(offer.uses_left) : null,
            offer.stacking === 'exclusive' ? t.offerAlone : null,
          ].filter((m): m is string => m !== null)
          const paused = offer.bundle?.state === 'member_unavailable'
          return (
            <li key={offer.id} className="nsm:flex nsm:flex-col nsm:gap-1.5 nsm:py-3 nsm:first:pt-0 nsm:last:pb-0">
              <p className="nsm:font-bold nsm:text-primary">{offer.label}</p>
              {terms.length > 0 ? (
                <ul className="nsm:flex nsm:flex-col nsm:gap-0.5 nsm:text-sm">
                  {terms.map((term) => (
                    <li key={term}>{term}</li>
                  ))}
                </ul>
              ) : null}
              {offer.bundle && offer.bundle.members.length > 0 ? (
                <p className="nsm:text-sm">
                  {t.offerBundleWith}{' '}
                  {offer.bundle.members.map((member, i) => (
                    <span key={`${member.product_id}:${member.variant_id ?? ''}`}>
                      {i > 0 ? (locale === 'ar' ? '، ' : ', ') : null}
                      {member.slug && member.state === 'available' ? (
                        <a className="nsm:underline nsm:underline-offset-2 nsm:hover:text-primary" href={localizedHref(locale, `/products/${member.slug}`)}>
                          {member.name}
                        </a>
                      ) : (
                        <span className={member.state === 'unavailable' ? 'nsm:text-muted nsm:line-through' : undefined}>{member.name}</span>
                      )}
                      {member.quantity > 1 ? ` ×${member.quantity}` : null}
                    </span>
                  ))}
                </p>
              ) : null}
              {paused ? <p className="nsm:text-sm nsm:text-muted">{t.offerBundleOff}</p> : null}
              {offer.role === 'reward' ? <p className="nsm:text-sm nsm:text-muted">{t.offerReward}</p> : null}
              {meta.length > 0 ? (
                <p className="nsm:flex nsm:flex-wrap nsm:gap-x-3 nsm:text-[13px] nsm:text-muted">
                  {meta.map((m) => (
                    <span key={m}>{m}</span>
                  ))}
                </p>
              ) : null}
            </li>
          )
        })}
      </ul>
      <p className="nsm:text-[13px] nsm:text-muted">{t.offerApplies}</p>
    </section>
  )
}

/** What the offer gives, in a line or one per tier. */
export function offerTerms(offer: ProductOffer, t: Words, money: (minor: number) => string): string[] {
  if (offer.kind === 'quantity_tiers') {
    return offer.tiers.map((tier) =>
      t.offerTier(tier.min_quantity, tier.mode === 'percent' ? t.offerPercent(tier.value) : t.offerAmount(money(tier.value))),
    )
  }
  if (offer.kind === 'buy_x_get_y' && offer.buy_x_get_y) {
    const rule = offer.buy_x_get_y
    const line = t.offerBuyGet(rule.buy_quantity, rule.get_quantity, rule.get_percent)
    return [rule.repeat === 'every_set' ? `${line} ${t.offerEverySet}` : line]
  }
  if (offer.kind === 'bundle' && offer.bundle) {
    const { mode, value } = offer.bundle
    return [mode === 'percent' ? t.offerBundle.percent(value) : t.offerBundle[mode](money(value))]
  }
  return []
}
