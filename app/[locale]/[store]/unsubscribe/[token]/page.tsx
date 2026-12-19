import { cookies } from 'next/headers'
import { env } from '@/env'
import { loadStoreBundle } from '@/lib/data'
import { localeParam } from '@/lib/locale-param'
import { DEVICE_COOKIE } from '@/lib/request'
import { unsubscribeCopy } from '@/platform-ui/unsubscribe/copy'
import { UnsubscribeView } from '@/platform-ui/unsubscribe/unsubscribe-view'
import { NoScriptNote } from '@/platform-ui/no-script-note'
import '@/platform-ui/platform.css'

/** Blocking, like the store layout: the page is rendered before the first byte, not streamed in hidden. */
export const instant = false

type Params = Promise<{ locale: string; store: string; token: string }>

/**
 * The marketing unsubscribe link (spec 2026-12-16 §5): a platform page, no sign-in. Read and stopped from the browser
 * (the limit is per device), so this is a shell around one island.
 */
export default function UnsubscribePage({ params }: { params: Params }) {
  return <UnsubscribeContent params={params} />
}

async function UnsubscribeContent({ params }: { params: Params }) {
  const { locale: raw, store: rawStore, token: rawToken } = await params
  const locale = localeParam(raw)
  const store = decodeURIComponent(rawStore)
  const token = decodeURIComponent(rawToken)
  const copy = unsubscribeCopy(locale)
  const [bundle, jar] = await Promise.all([loadStoreBundle(store, locale), cookies()])
  // An unknown or closed store: the layout shows the platform's page instead.
  if (!bundle.ok) return null
  return (
    <>
      <title>{copy.pageTitle.replace('{store}', bundle.value.store.name)}</title>
      <meta name="robots" content="noindex" />
      <meta name="referrer" content="no-referrer" />
      <NoScriptNote text={copy.needsJs} />
      <UnsubscribeView
        apiUrl={env.NEXT_PUBLIC_API_URL}
        store={store}
        storeName={bundle.value.store.name}
        locale={locale}
        deviceId={jar.get(DEVICE_COOKIE)?.value ?? null}
        token={token}
        copy={copy}
      />
    </>
  )
}
