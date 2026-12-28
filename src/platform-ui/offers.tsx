'use client'

import { useState } from 'react'
import type { QuoteLive } from '@/core/contract'
import type { LinkedProductCard } from '@/core/contract/curated'
import { addToCart } from '@/core/modules/cart'
import { localizedHref, type Locale } from '@/core/shared/i18n'
import { storageScope } from '@/core/shared/storage'

/*
 * What the cart and the checkout share about offers and codes (backend reply 2026-12-25 §1.2, §2.2): the offers apply by
 * themselves on the quote, a code may come back unused (code_state not_applied) with no error, and the quote lists what
 * the cart's products are often bought with.
 */

/** The words both pages use. {code} a coupon or a friend's code, {name} a product. */
export interface OfferWords {
  /** code_state not_applied, by code_reason. */
  codeNotUsed: Record<'offers_save_more' | 'minimum_after_offers' | 'exit_offer_saves_more' | 'none', string>
  /** code_reason code_saves_more: the code is used and the offers are not. */
  codeOverOffers: string
  /** A cart line an offer covers. */
  offerOnLine: string
  boughtTogether: string
  addPaired: string
  addPairedLabel: string
  pairedAdded: string
  choosePaired: string
  choosePairedLabel: string
  /** The browser would not save the cart. */
  pairedFailed: string
}

export const OFFER_WORDS: Record<Locale, OfferWords> = {
  ar: {
    codeNotUsed: {
      offers_save_more: 'الكود {code} مش متطبّق: العرض بيوفّرلك أكتر.',
      minimum_after_offers: 'الكود {code} مش متطبّق: محتاج تشتري بأكتر بعد خصم العرض.',
      exit_offer_saves_more: 'الكود {code} مش متطبّق: العرض اللي معاك بيوفّرلك أكتر.',
      none: 'الكود {code} مش متطبّق على السلة دي.',
    },
    codeOverOffers: 'الكود بيوفّرلك أكتر من العروض، فاتطبّق هو بدلها.',
    offerOnLine: 'عليه عرض',
    boughtTogether: 'بيتشروا مع بعض كتير',
    addPaired: 'ضيف',
    addPairedLabel: 'ضيف {name} للسلة',
    pairedAdded: 'اتضاف {name} للسلة',
    choosePaired: 'اختار',
    choosePairedLabel: 'اختار مقاس أو لون {name}',
    pairedFailed: 'المتصفح ما حفظش السلة. جرّب تاني.',
  },
  en: {
    codeNotUsed: {
      offers_save_more: "The code {code} isn't applied: the offer saves you more.",
      minimum_after_offers: "The code {code} isn't applied: it needs a bigger order after the offer's discount.",
      exit_offer_saves_more: "The code {code} isn't applied: your offer saves you more.",
      none: "The code {code} isn't applied to this cart.",
    },
    codeOverOffers: 'The code saves you more than the offers, so it is used instead.',
    offerOnLine: 'On offer',
    boughtTogether: 'Often bought together',
    addPaired: 'Add',
    addPairedLabel: 'Add {name} to the cart',
    pairedAdded: '{name} added to the cart',
    choosePaired: 'Choose',
    choosePairedLabel: 'Choose an option for {name}',
    pairedFailed: "Your browser didn't save the cart. Try again.",
  },
}

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''))

/** What the shopper is told about the code sent: null when it simply applied, or when none was sent. */
export function codeNoteOf(quote: QuoteLive, sent: string | null, words: OfferWords): string | null {
  if (quote.code_state === 'not_applied' && sent) {
    const reason = quote.code_reason in words.codeNotUsed ? (quote.code_reason as keyof OfferWords['codeNotUsed']) : 'none'
    return fill(words.codeNotUsed[reason], { code: sent })
  }
  return quote.code_state === 'applied' && quote.code_reason === 'code_saves_more' ? words.codeOverOffers : null
}

/** Each discount by its name (an offer, the coupon, a friend's code); one row when the quote gave no lines. */
export function DiscountRows({ quote, fallback, money }: { quote: QuoteLive; fallback: string; money: (minor: number) => string }) {
  const lines = quote.discount_lines.filter((line) => line.amount > 0)
  if (lines.length === 0) {
    return quote.discount_amount > 0 ? (
      <div data-testid="plt-discount">
        <dt>{fallback}</dt>
        <dd>−{money(quote.discount_amount)}</dd>
      </div>
    ) : null
  }
  return lines.map((line, i) => (
    <div key={`${line.source}:${line.offer_id ?? line.code}:${i}`} data-testid="plt-discount">
      <dt>{line.label_text || fallback}</dt>
      <dd>−{money(line.amount)}</dd>
    </div>
  ))
}

/** A cart line's share of its offer, under its name. */
export function LineOffer({ item, words, money }: { item: QuoteLive['items'][number]; words: OfferWords; money: (minor: number) => string }) {
  if (!item.offer_id || item.offer_discount_amount <= 0) return null
  return (
    <span className="plt-line-offer">
      {words.offerOnLine}: −{money(item.offer_discount_amount)}
    </span>
  )
}

type PairedProps = {
  cards: LinkedProductCard[]
  locale: Locale
  words: OfferWords
  money: (minor: number, currency: string) => string
}

/**
 * The quote's frequently_bought_together ([] while cross-selling is off): a product with no options goes in with one tap,
 * one with options opens its page to choose them. Adding saves the cart; the page reprices on the cart's change event.
 */
export function PairedProducts({ cards, locale, words, money }: PairedProps) {
  const [said, setSaid] = useState('')
  const [failed, setFailed] = useState(false)
  if (cards.length === 0) return null

  const add = (card: LinkedProductCard) => {
    const saved = addToCart(window, storageScope(window), { product_id: card.id, variant_id: null, quantity: 1 })
    if (!saved.ok) {
      setFailed(true)
      return
    }
    setFailed(false)
    // The cart's own change event prices it again.
    setSaid(fill(words.pairedAdded, { name: card.name ?? '' }))
  }

  return (
    <section className="plt-paired" aria-labelledby="plt-paired-title">
      <h2 id="plt-paired-title" className="plt-paired__title">
        {words.boughtTogether}
      </h2>
      <p role="status" aria-live="polite" className="plt-sr-only">
        {said}
      </p>
      {failed ? (
        <p role="alert" className="plt-field-error">
          {words.pairedFailed}
        </p>
      ) : null}
      <ul className="plt-paired__list">
        {cards.map((card) => {
          const href = localizedHref(locale, `/products/${encodeURIComponent(card.slug)}`)
          const name = card.name ?? ''
          return (
            <li key={card.id} className="plt-paired__card">
              <a className="plt-paired__media" href={href} tabIndex={-1} aria-hidden="true">
                {card.image ? <img src={card.image} alt="" width={72} height={72} loading="lazy" /> : null}
              </a>
              <span className="plt-paired__body">
                <a className="plt-paired__name" href={href}>
                  {name}
                </a>
                <span className="plt-paired__price">
                  {money(card.price.amount, card.price.currency)}
                  {card.price.compare_at_amount && card.price.compare_at_amount > card.price.amount ? (
                    <s className="plt-paired__was">{money(card.price.compare_at_amount, card.price.currency)}</s>
                  ) : null}
                </span>
              </span>
              {card.purchase === 'simple' ? (
                <button
                  type="button"
                  className="plt-button plt-button--quiet plt-paired__action"
                  aria-label={fill(words.addPairedLabel, { name })}
                  onClick={() => add(card)}
                >
                  {words.addPaired}
                </button>
              ) : (
                <a
                  className="plt-button plt-button--quiet plt-paired__action"
                  href={href}
                  aria-label={fill(words.choosePairedLabel, { name })}
                >
                  {words.choosePaired}
                </a>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
