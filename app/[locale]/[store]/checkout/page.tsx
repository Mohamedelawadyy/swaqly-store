import { isRestaurant } from '@/core'
import { cookies } from 'next/headers'
import { env } from '@/env'
import { loadStoreBundle } from '@/lib/data'
import { localeParam } from '@/lib/locale-param'
import { DEVICE_COOKIE, REF, REF_COOKIE } from '@/lib/request'
import { CheckoutView } from '@/platform-ui/checkout/checkout-view'
import { checkoutCopy } from '@/platform-ui/checkout/copy'
import { NoScriptNote } from '@/platform-ui/no-script-note'
import '@/platform-ui/platform.css'
import { shopOf } from './shop'

/** Blocking, like the store layout: the page is rendered before the first byte, not streamed in hidden. */
export const instant = false

type Params = Promise<{ locale: string; store: string }>

/**
 * The checkout: a platform page (spec 2026-12-15 §7), the same for every theme, inside the theme's layout. The cart and
 * the order request live in the browser, so the page is a shell around one client island.
 */
export default function CheckoutPage({ params }: { params: Params }) {
  return <CheckoutContent params={params} />
}

async function CheckoutContent({ params }: { params: Params }) {
  const { locale: raw, store: rawStore } = await params
  const locale = localeParam(raw)
  const store = decodeURIComponent(rawStore)
  const [bundle, jar] = await Promise.all([loadStoreBundle(store, locale), cookies()])
  // An unknown or closed store: the layout shows the platform's page instead.
  if (!bundle.ok) return null
  const copy = checkoutCopy(locale, { delivery: isRestaurant(bundle.value.store) })
  // The friend's code a ?ref= link left (spec 2026-12-17 §7); only while the store runs invites.
  const ref = jar.get(REF_COOKIE)?.value ?? ''
  const referral = bundle.value.store.loyalty?.referrals && REF.test(ref) ? ref : null
  return (
    <>
      <title>{copy.pageTitle.replace('{store}', bundle.value.store.name)}</title>
      <meta name="robots" content="noindex" />
      <NoScriptNote text={copy.needsJs} />
      <CheckoutView
        apiUrl={env.NEXT_PUBLIC_API_URL}
        store={store}
        locale={locale}
        deviceId={jar.get(DEVICE_COOKIE)?.value ?? null}
        copy={copy}
        shop={shopOf(bundle.value.store, locale)}
        referral={referral}
      />
    </>
  )
}
