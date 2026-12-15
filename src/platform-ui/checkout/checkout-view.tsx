'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CartLine } from '@/core/contract'
import type { CustomField, ShippingRegions } from '@/core/contract/curated'
import type { CheckoutFormLive } from '@/core/contract/live-extensions'
import { clearCoupon, lineKey, readCart, readCoupon, saveCoupon, setLineQuantity, subscribeCart } from '@/core/modules/cart'
import { fetchQuote, fetchRegions, priceCart, readDraft, saveDraft, type PricedCart } from '@/core/modules/checkout'
import { localizedHref, type Locale } from '@/core/shared/i18n'
import { formatMoney } from '@/core/shared/money'
import type { CheckoutCopy } from './copy'
import { Field } from './field'
import { buildForm, type FieldId, type FormField, type FormValues } from './form-model'
import { Summary } from './summary'

/*
 * The checkout (spec 2026-12-15 §7): the form the store asks for, the cart priced by the backend's quote (with the
 * region once picked), cash on delivery. What is typed is kept in this tab's draft. Every amount comes from the quote.
 */

const DRAFT_MS = 300

export type CheckoutShop = {
  name: string
  country: string
  acceptingOrders: boolean
  holiday: { stopOrders: boolean; until: string | null; message: string | null }
  whatsapp: string | null
  consentText: string | null
  checkoutForm: CheckoutFormLive | null
  checkoutFields: CustomField[]
}

type Props = { apiUrl: string; store: string; locale: Locale; deviceId: string | null; copy: CheckoutCopy; shop: CheckoutShop }

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''))

const SECTIONS: { key: FormField['section']; title: keyof CheckoutCopy }[] = [
  { key: 'contact', title: 'contact' },
  { key: 'address', title: 'address' },
  { key: 'extra', title: 'extra' },
]

export function CheckoutView({ apiUrl, store, locale, deviceId, copy, shop }: Props) {
  const [lines, setLines] = useState<CartLine[] | null>(null)
  const [priced, setPriced] = useState<PricedCart | null>(null)
  const [busy, setBusy] = useState(false)
  const [regions, setRegions] = useState<ShippingRegions | null>(null)
  const [regionsReady, setRegionsReady] = useState(false)
  const [values, setValues] = useState<FormValues>({})
  const [errors, setErrors] = useState<Partial<Record<FieldId, string>>>({})
  const [couponInput, setCouponInput] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null)
  const [couponError, setCouponError] = useState<string | null>(null)
  const [announce, setAnnounce] = useState('')

  const requestId = useRef(0)
  const ownWrite = useRef(false)
  const region = useRef<string | null>(null)
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const closed = !shop.acceptingOrders || shop.holiday.stopOrders
  const ctx = useMemo(() => ({ apiUrl, store, locale, deviceId: deviceId ?? undefined }), [apiUrl, store, locale, deviceId])
  const host = () => location.host

  const own = <T,>(write: () => T): T => {
    ownWrite.current = true
    try {
      return write()
    } finally {
      ownWrite.current = false
    }
  }

  const price = useCallback(
    async (current: CartLine[], coupon: string | null, opts: { couponJustTried?: boolean } = {}) => {
      const id = ++requestId.current
      setBusy(true)
      const picked = region.current
      const result = await priceCart(current, coupon, (body) =>
        fetchQuote(ctx, picked ? { ...body, shipping_address: { region: picked } } : body),
      )
      if (id !== requestId.current) return
      setBusy(false)

      if (result.status === 'priced') {
        const lowered = Object.entries(result.quantities)
        if (lowered.length) {
          own(() => {
            for (const [key, quantity] of lowered) {
              const line = current.find((l) => lineKey(l) === key)
              if (line) setLineQuantity(window, location.host, { product_id: line.product_id, variant_id: line.variant_id ?? null }, quantity)
            }
          })
          setLines(readCart(window, location.host))
        }
        setAnnounce(opts.couponJustTried && !result.couponIssue ? copy.couponApplied : copy.totalUpdated)
      }
      if ((result.status === 'priced' || result.status === 'all_unavailable') && coupon) {
        if (result.couponIssue) {
          own(() => clearCoupon(window, location.host))
          setAppliedCoupon(null)
          setCouponError(result.couponIssue.message)
        } else if (result.status === 'priced') {
          own(() => saveCoupon(window, location.host, coupon))
          setAppliedCoupon(coupon)
          setCouponError(null)
        }
      }
      setPriced(result)
    },
    [ctx, copy],
  )

  // First read: the draft, the cart, the regions; then changes to the cart from other tabs.
  useEffect(() => {
    if (closed) return
    const draft = (readDraft(window, location.host) ?? {}) as FormValues
    const coupon = readCoupon(window, location.host)
    const current = readCart(window, location.host)
    /* eslint-disable react-hooks/set-state-in-effect -- the browser's storage is only readable after hydration */
    setValues(draft)
    setLines(current)
    setAppliedCoupon(coupon)
    setCouponInput(coupon ?? '')
    /* eslint-enable react-hooks/set-state-in-effect */

    const savedRegion = typeof draft.region === 'string' && draft.region ? draft.region : null
    const regionsCall = fetchRegions(ctx).then((result) => {
      const found = result.ok ? result.data : null
      setRegions(found)
      setRegionsReady(true)
      return found
    })
    if (savedRegion) {
      // A region from the draft counts only in a zones store: wait for the mode before pricing with it.
      void regionsCall.then((found) => {
        region.current = found?.mode === 'zones' && found.regions.some((r) => r.code === savedRegion) ? savedRegion : null
        if (current.length) void price(current, coupon)
      })
    } else if (current.length) {
      void price(current, coupon)
    }

    const stop = subscribeCart(window, location.host, (next) => {
      if (ownWrite.current) return
      const nextCoupon = readCoupon(window, location.host)
      setLines(next)
      setAppliedCoupon(nextCoupon)
      if (next.length) void price(next, nextCoupon)
    })
    return () => {
      stop()
      if (draftTimer.current) clearTimeout(draftTimer.current)
    }
  }, [closed, ctx, price])

  const quote = priced?.status === 'priced' ? priced.quote : null
  const requiresShipping = quote?.requires_shipping ?? true
  const fields = useMemo(
    () =>
      buildForm({
        form: shop.checkoutForm,
        checkoutFields: shop.checkoutFields,
        requiresShipping,
        regions,
        consentLabel: shop.consentText || copy.consent,
        fallbackLabels: copy.fallback,
      }),
    [shop.checkoutForm, shop.checkoutFields, shop.consentText, requiresShipping, regions, copy],
  )

  const setValue = (id: FieldId, value: string | boolean) => {
    const next = { ...values, [id]: value }
    setValues(next)
    if (errors[id]) setErrors((before) => ({ ...before, [id]: undefined }))
    if (draftTimer.current) clearTimeout(draftTimer.current)
    draftTimer.current = setTimeout(() => saveDraft(window, host(), next as Record<string, string | boolean>), DRAFT_MS)
    if (id === 'region') {
      region.current = typeof value === 'string' && value ? value : null
      if (lines?.length) void price(lines, appliedCoupon)
    }
  }

  const applyCoupon = () => {
    const code = couponInput.trim()
    if (!code || !lines) return
    setCouponError(null)
    void price(readCart(window, host()), code, { couponJustTried: true })
  }

  const removeCoupon = () => {
    own(() => clearCoupon(window, host()))
    setAppliedCoupon(null)
    setCouponInput('')
    if (lines?.length) void price(readCart(window, host()), null)
  }

  const money = (minor: number) => formatMoney(minor, quote?.currency ?? 'EGP', locale)

  if (closed) {
    const until = shop.holiday.until
      ? new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(shop.holiday.until))
      : null
    return (
      <div className="plt-page plt-checkout plt-cart--empty">
        <h1 className="plt-cart__title">{copy.title}</h1>
        <p>{shop.holiday.stopOrders ? (until ? fill(copy.holiday, { until }) : copy.holidayNoDate) : copy.closed}</p>
        {shop.holiday.stopOrders && shop.holiday.message ? <p className="plt-note">{shop.holiday.message}</p> : null}
        <a className="plt-button" href={localizedHref(locale, '/')}>
          {copy.backToShop}
        </a>
      </div>
    )
  }

  if (lines === null || !regionsReady || (priced === null && lines.length > 0)) {
    return <p className="plt-cart__loading">{copy.loading}</p>
  }

  if (lines.length === 0) {
    return (
      <div className="plt-page plt-checkout plt-cart--empty">
        <h1 className="plt-cart__title">{copy.title}</h1>
        <p>{copy.empty}</p>
        <a className="plt-button" href={localizedHref(locale, '/')}>
          {copy.backToShop}
        </a>
      </div>
    )
  }

  const issues = priced && (priced.status === 'priced' || priced.status === 'all_unavailable') ? priced.issues : {}
  const unavailable = lines.filter((l) => issues[lineKey(l)]?.kind === 'unavailable')
  const regionRequired = quote?.shipping?.basis === 'region_required'
  const codRefused = quote?.shipping?.cod === 'not_allowed'
  const minOrderLeft = quote?.min_order_remaining?.state === 'remaining' ? quote.min_order_remaining.amount : 0
  const canPlace =
    !!quote && !busy && !regionRequired && !codRefused && minOrderLeft === 0 && unavailable.length === 0 && quote.can_place !== false
  const cartHref = localizedHref(locale, '/cart')

  const sections = SECTIONS.map((s) => ({ ...s, fields: fields.filter((f) => f.section === s.key) })).filter((s) => s.fields.length)

  return (
    <div className="plt-page plt-checkout">
      <h1 className="plt-cart__title">{copy.title}</h1>
      <p role="status" aria-live="polite" className="plt-sr-only">
        {announce}
      </p>
      <nav className="plt-steps" aria-label={copy.stepsLabel}>
        <ol>
          <li className="plt-steps__item plt-steps__item--done">
            <a href={cartHref}>
              <span className="plt-steps__num" aria-hidden="true">
                1
              </span>
              <span>{copy.stepCart}</span>
            </a>
          </li>
          <li className="plt-steps__item plt-steps__item--current" aria-current="step">
            <span className="plt-steps__num" aria-hidden="true">
              2
            </span>
            <span>{copy.stepDetails}</span>
          </li>
          <li className="plt-steps__item">
            <span className="plt-steps__num" aria-hidden="true">
              3
            </span>
            <span>{copy.stepConfirm}</span>
          </li>
        </ol>
      </nav>

      <div className="plt-cart__layout plt-checkout__layout">
        <form id="plt-checkout-form" className="plt-checkout__form" noValidate onSubmit={(e) => e.preventDefault()}>
          {sections.map((section, index) => {
            const number = index + 1
            return (
              <section key={section.key} className="plt-checkout__section" aria-labelledby={`plt-sec-${section.key}`}>
                <h2 id={`plt-sec-${section.key}`} className="plt-checkout__heading">
                  <span className="plt-checkout__num" aria-hidden="true">
                    {number}
                  </span>
                  {copy[section.title] as string}
                  {section.key === 'extra' ? <span className="plt-checkout__aside">{copy.extraNote}</span> : null}
                </h2>
                <div className="plt-checkout__fields">
                  {section.fields.map((field) => (
                    <Field
                      key={field.id}
                      field={field}
                      value={values[field.id]}
                      error={errors[field.id]}
                      country={shop.country}
                      words={{ optional: copy.optional, choose: copy.choose }}
                      onChange={setValue}
                    />
                  ))}
                  {section.key === 'contact' ? (
                    // A trap for robots: people never see it, so it stays empty for them. Never sent.
                    <div className="plt-hp" aria-hidden="true">
                      <label>
                        Website
                        <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
                      </label>
                    </div>
                  ) : null}
                </div>
              </section>
            )
          })}
          <section className="plt-checkout__section" aria-labelledby="plt-sec-payment">
            <h2 id="plt-sec-payment" className="plt-checkout__heading">
              <span className="plt-checkout__num" aria-hidden="true">
                {sections.length + 1}
              </span>
              {copy.payment}
            </h2>
            <label className="plt-pay">
              <input type="radio" name="payment_method" value="cod" defaultChecked />
              <span className="plt-pay__body">
                <span className="plt-pay__title">{copy.cod}</span>
                <span className="plt-pay__hint">{copy.codHint}</span>
              </span>
            </label>
          </section>
        </form>

        <Summary
          quote={quote}
          busy={busy}
          copy={copy}
          money={money}
          coupon={
            priced?.status === 'winding_down'
              ? null
              : {
                  input: couponInput,
                  applied: appliedCoupon,
                  error: couponError,
                  onInput: setCouponInput,
                  onApply: applyCoupon,
                  onRemove: removeCoupon,
                }
          }
        >
          {priced?.status === 'winding_down' ? <p className="plt-alert">{copy.windingDown}</p> : null}
          {priced?.status === 'failed' ? (
            <div className="plt-alert">
              <p>{priced.message || copy.failed}</p>
              <button type="button" className="plt-button plt-button--quiet" onClick={() => void price(lines, appliedCoupon)}>
                {copy.retry}
              </button>
            </div>
          ) : null}
          {codRefused ? <p className="plt-alert">{copy.codNotAllowed}</p> : null}
          {minOrderLeft > 0 || unavailable.length > 0 || priced?.status === 'all_unavailable' ? (
            <div className="plt-note plt-checkout__blocker">
              {minOrderLeft > 0 ? <p>{fill(copy.minOrderLeft, { amount: money(minOrderLeft) })}</p> : null}
              {unavailable.length > 0 || priced?.status === 'all_unavailable' ? <p>{copy.unavailableInCart}</p> : null}
              <a className="plt-button plt-button--quiet" href={cartHref}>
                {copy.backToCart}
              </a>
            </div>
          ) : null}
          <button type="submit" form="plt-checkout-form" className="plt-button plt-button--wide" disabled={!canPlace}>
            {copy.placeOrder}
          </button>
        </Summary>
      </div>
    </div>
  )
}
