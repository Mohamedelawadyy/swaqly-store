import { isRestaurant } from '@/core'
import { cookies } from 'next/headers'
import { env } from '@/env'
import { loadStoreBundle } from '@/lib/data'
import { localeParam } from '@/lib/locale-param'
import { DEVICE_COOKIE } from '@/lib/request'
import { AccountView } from '@/platform-ui/account/account-view'
import { accountCopy } from '@/platform-ui/account/copy'
import { NoScriptNote } from '@/platform-ui/no-script-note'
import '@/platform-ui/platform.css'

/** Blocking, like the store layout: the page is rendered before the first byte, not streamed in hidden. */
export const instant = false

type Params = Promise<{ locale: string; store: string; section?: string[] }>
type SearchParams = Promise<Record<string, string | string[] | undefined>>

/**
 * The shopper's account (spec 2026-12-16): sign in, my orders, addresses, profile. A platform page, the same for every
 * theme; the session lives in the browser and the API is called from there, so this is a shell around one island.
 */
export default function AccountPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  return <AccountContent params={params} searchParams={searchParams} />
}

async function AccountContent({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const [{ locale: raw, store: rawStore, section = [] }, query] = await Promise.all([params, searchParams])
  const locale = localeParam(raw)
  const store = decodeURIComponent(rawStore)
  const [bundle, jar] = await Promise.all([loadStoreBundle(store, locale), cookies()])
  // An unknown or closed store: the layout shows the platform's page instead.
  if (!bundle.ok) return null
  const copy = accountCopy(locale, { delivery: isRestaurant(bundle.value.store) })
  const shop = bundle.value.store
  // What the store runs (spec 2026-12-17 §4): a section it does not run is not in the menu.
  const features = { invite: shop.loyalty?.referrals != null, reviews: shop.reviews?.enabled === true }
  return (
    <>
      <title>{copy.pageTitle.replace('{store}', bundle.value.store.name)}</title>
      <meta name="robots" content="noindex" />
      <NoScriptNote text={copy.needsJs} />
      <AccountView
        apiUrl={env.NEXT_PUBLIC_API_URL}
        store={store}
        locale={locale}
        deviceId={jar.get(DEVICE_COOKIE)?.value ?? null}
        country={bundle.value.store.country}
        botCheck={shop.order_protection?.bot_check === 'on'}
        path={section.map((s) => decodeURIComponent(s))}
        signup={query.signup === '1'}
        next={query.next === 'checkout' ? 'checkout' : null}
        features={features}
        copy={copy}
      />
    </>
  )
}
