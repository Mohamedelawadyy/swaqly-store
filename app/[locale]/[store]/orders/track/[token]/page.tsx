import { isRestaurant, isServices } from '@/core'
import { cookies } from 'next/headers'
import { env } from '@/env'
import { loadStoreBundle } from '@/lib/data'
import { localeParam } from '@/lib/locale-param'
import { DEVICE_COOKIE } from '@/lib/request'
import { orderCopy } from '@/platform-ui/order/copy'
import { OrderView } from '@/platform-ui/order/order-view'
import { NoScriptNote } from '@/platform-ui/no-script-note'
import '@/platform-ui/platform.css'

/** Blocking, like the store layout: the page is rendered before the first byte, not streamed in hidden. */
export const instant = false

type Params = Promise<{ locale: string; store: string; token: string }>
type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>

/**
 * The order page (spec 2026-12-15 §7): the thanks right after checkout (?placed=1) and tracking afterwards, the same
 * for every theme. The order is fetched in the browser by its token (rate limits are per device), so this is a shell.
 */
export default function OrderPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  return <OrderContent params={params} searchParams={searchParams} />
}

async function OrderContent({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const [{ locale: raw, store: rawStore, token: rawToken }, query] = await Promise.all([params, searchParams])
  const locale = localeParam(raw)
  const store = decodeURIComponent(rawStore)
  const token = decodeURIComponent(rawToken)
  const [bundle, jar] = await Promise.all([loadStoreBundle(store, locale), cookies()])
  // An unknown or closed store: the layout shows the platform's page instead.
  if (!bundle.ok) return null
  const copy = orderCopy(locale, {
    delivery: isRestaurant(bundle.value.store),
    booking: isServices(bundle.value.store),
  })
  return (
    <>
      <title>{copy.pageTitle.replace('{store}', bundle.value.store.name)}</title>
      <meta name="robots" content="noindex" />
      <NoScriptNote text={copy.needsJs} />
      <OrderView
        apiUrl={env.NEXT_PUBLIC_API_URL}
        store={store}
        locale={locale}
        deviceId={jar.get(DEVICE_COOKIE)?.value ?? null}
        token={token}
        placed={query.placed === '1'}
        whatsapp={bundle.value.store.contact?.whatsapp ?? null}
        reviews={bundle.value.store.reviews ?? null}
        review={query.review === '1'}
        reviewProduct={typeof query.product === 'string' ? query.product : null}
        copy={copy}
      />
    </>
  )
}
