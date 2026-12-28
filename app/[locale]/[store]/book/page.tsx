import { cleanInputs, takesBookings } from '@/core'
import { rentalBooking } from '@/core/modules/booking'
import { cookies } from 'next/headers'
import { env } from '@/env'
import { localizedHref } from '@/core/shared/i18n'
import { loadStoreBundle } from '@/lib/data'
import { localeParam } from '@/lib/locale-param'
import { DEVICE_COOKIE } from '@/lib/request'
import { CheckoutView, type Booking } from '@/platform-ui/checkout/checkout-view'
import { checkoutCopy } from '@/platform-ui/checkout/copy'
import { NoScriptNote } from '@/platform-ui/no-script-note'
import { loadTheme } from '@/themes/registry'
import '@/platform-ui/platform.css'
import { shopOf } from '../checkout/shop'
import { ThemeMissing } from '../theme-missing'

/** Blocking, like the store layout: the page is rendered before the first byte, not streamed in hidden. */
export const instant = false

type Params = Promise<{ locale: string; store: string }>
type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>

/** An id or a slug from the address; anything else is ignored. */
const SAFE = /^[A-Za-z0-9-]{1,80}$/
const one = (value: string | string[] | undefined): string | null =>
  typeof value === 'string' && SAFE.test(value) ? value : null
/** A rental's instant from the product page: ISO-8601 with its offset, whole minutes; anything else is ignored. */
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:00)?([+-]\d{2}:\d{2}|Z)$/
const instantParam = (value: string | string[] | undefined): string | null =>
  typeof value === 'string' && INSTANT.test(value) ? value : null

/** The service's answers (?inputs={json}, from the product page): unreadable ones are dropped; the quote checks the rest. */
function answers(value: string | string[] | undefined) {
  if (typeof value !== 'string' || value.length > 8000) return null
  try {
    return cleanInputs(JSON.parse(value))
  } catch {
    return null
  }
}

/**
 * Booking a service (spec 2026-12-22 services booking): the checkout in booking mode, the one service from the address
 * (?product=&variant=&inputs=&from=). Only a services store has it; elsewhere the theme's not-found page.
 * A rental (business-types §74.2), in any store: ?starts=&ends=&unit= add the stretch the quote priced to the line.
 */
export default function BookPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  return <BookContent params={params} searchParams={searchParams} />
}

async function BookContent({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const [{ locale: raw, store: rawStore }, query] = await Promise.all([params, searchParams])
  const locale = localeParam(raw)
  const store = decodeURIComponent(rawStore)
  const [bundle, jar] = await Promise.all([loadStoreBundle(store, locale), cookies()])
  // An unknown or closed store: the layout shows the platform's page instead.
  if (!bundle.ok) return null
  const info = bundle.value.store
  const starts = instantParam(query.starts)
  const ends = instantParam(query.ends)
  const rental = !!starts && !!ends && Date.parse(starts) < Date.parse(ends)
  if (!takesBookings(info) && !rental) {
    const mod = await loadTheme(bundle.value.theme.theme.key)
    return <ThemeMissing mod={mod} store={info} locale={locale} />
  }
  const copy = checkoutCopy(locale, { booking: true, rental })
  const product = one(query.product)
  const from = one(query.from)
  const inputs = answers(query.inputs)
  const booking: Booking = {
    line: product
      ? {
          product_id: product,
          variant_id: one(query.variant),
          quantity: 1,
          ...(inputs ? { inputs } : {}),
          ...(rental ? { booking: rentalBooking(starts!, ends!, one(query.unit)) } : {}),
        }
      : null,
    backHref: localizedHref(locale, from ? `/products/${from}` : '/'),
    timeZone: info.timezone ?? null,
  }
  return (
    <>
      <title>{copy.pageTitle.replace('{store}', info.name)}</title>
      <meta name="robots" content="noindex" />
      <NoScriptNote text={copy.needsJs} />
      <CheckoutView
        apiUrl={env.NEXT_PUBLIC_API_URL}
        store={store}
        locale={locale}
        deviceId={jar.get(DEVICE_COOKIE)?.value ?? null}
        copy={copy}
        shop={shopOf(info, locale)}
        booking={booking}
      />
    </>
  )
}
