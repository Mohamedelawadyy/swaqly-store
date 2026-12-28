import { cookies } from 'next/headers'
import { env } from '@/env'
import { loadStoreBundle } from '@/lib/data'
import { localeParam } from '@/lib/locale-param'
import { DEVICE_COOKIE } from '@/lib/request'
import { isRestaurant, isServices } from '@/core'
import { lookupCopy } from '@/platform-ui/lookup/copy'
import { orderCopy } from '@/platform-ui/order/copy'
import { LookupView } from '@/platform-ui/lookup/lookup-view'
import { NoScriptNote } from '@/platform-ui/no-script-note'
import '@/platform-ui/platform.css'

/** Blocking, like the store layout: the page is rendered before the first byte, not streamed in hidden. */
export const instant = false

type Params = Promise<{ locale: string; store: string }>

/**
 * «طلباتي» before shopper accounts (spec 2026-12-16 §4): find an order by its number and phone, then open its page. A
 * platform page, the same for every theme; the search runs in the browser, so this is a shell around one island.
 */
export default function OrdersPage({ params }: { params: Params }) {
  return <OrdersContent params={params} />
}

async function OrdersContent({ params }: { params: Params }) {
  const { locale: raw, store: rawStore } = await params
  const locale = localeParam(raw)
  const store = decodeURIComponent(rawStore)
  const copy = lookupCopy(locale)
  const [bundle, jar] = await Promise.all([loadStoreBundle(store, locale), cookies()])
  // An unknown or closed store: the layout shows the platform's page instead.
  if (!bundle.ok) return null
  return (
    <>
      <title>{copy.pageTitle.replace('{store}', bundle.value.store.name)}</title>
      <meta name="robots" content="noindex" />
      <NoScriptNote text={copy.needsJs} />
      <LookupView
        apiUrl={env.NEXT_PUBLIC_API_URL}
        store={store}
        locale={locale}
        deviceId={jar.get(DEVICE_COOKIE)?.value ?? null}
        whatsapp={bundle.value.store.contact?.whatsapp ?? null}
        copy={copy}
        orderCopy={orderCopy(locale, {
          delivery: isRestaurant(bundle.value.store),
          booking: isServices(bundle.value.store),
        })}
      />
    </>
  )
}
