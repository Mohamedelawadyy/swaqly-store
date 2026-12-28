import { isRestaurant } from '@/core'
import { cookies } from 'next/headers'
import { env } from '@/env'
import { loadStoreBundle } from '@/lib/data'
import { localeParam } from '@/lib/locale-param'
import { DEVICE_COOKIE } from '@/lib/request'
import { CartView } from '@/platform-ui/cart/cart-view'
import { cartCopy } from '@/platform-ui/cart/copy'
import { NoScriptNote } from '@/platform-ui/no-script-note'
import '@/platform-ui/platform.css'

/** Blocking, like the store layout: the page is rendered before the first byte, not streamed in hidden. */
export const instant = false

type Params = Promise<{ locale: string; store: string }>

/**
 * The cart: a platform page (spec 2026-12-14 §7), the same for every theme, inside the theme's layout. The cart lives
 * in the browser, so the page is a shell around one client island.
 */
export default function CartPage({ params }: { params: Params }) {
  return <CartContent params={params} />
}

async function CartContent({ params }: { params: Params }) {
  const { locale: raw, store: rawStore } = await params
  const locale = localeParam(raw)
  const store = decodeURIComponent(rawStore)
  const [bundle, jar] = await Promise.all([loadStoreBundle(store, locale), cookies()])
  // An unknown or closed store: the layout shows the platform's page instead.
  if (!bundle.ok) return null
  const copy = cartCopy(locale, { delivery: isRestaurant(bundle.value.store) })
  return (
    <>
      <title>{copy.pageTitle.replace('{store}', bundle.value.store.name)}</title>
      <meta name="robots" content="noindex" />
      <NoScriptNote text={copy.needsJs} />
      <CartView
        apiUrl={env.NEXT_PUBLIC_API_URL}
        store={store}
        locale={locale}
        deviceId={jar.get(DEVICE_COOKIE)?.value ?? null}
        copy={copy}
        coupons={bundle.value.store.capabilities?.coupons !== 'off'}
        maxPerItem={bundle.value.store.order_protection?.max_quantity_per_item ?? 0}
      />
    </>
  )
}
