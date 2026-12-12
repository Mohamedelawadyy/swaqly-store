import type { Locale } from '@souqly/core'
import { Suspense } from 'react'
import { loadRender, loadStoreBundle } from '../../../../lib/data'
import { loadTheme } from '../../../../lib/theme-registry'

type Params = Promise<{ locale: string; store: string; path?: string[] }>

export default function StorefrontPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={null}>
      <PageContent params={params} />
    </Suspense>
  )
}

async function PageContent({ params }: { params: Params }) {
  const { locale: raw, store: rawStore, path: segments } = await params
  const locale: Locale = raw === 'en' ? 'en' : 'ar'
  const store = decodeURIComponent(rawStore)
  const path = '/' + (segments ?? []).map(decodeURIComponent).join('/')
  const [bundle, render] = await Promise.all([loadStoreBundle(store, locale), loadRender(store, locale, path)])
  const mod = await loadTheme(render.theme.key)
  const Template = mod.templates[render.type] ?? mod.templates.not_found
  if (!Template) return null
  return (
    <>
      {render.http_status === 404 ? <meta name="robots" content="noindex" /> : null}
      <title>{bundle.store.name}</title>
      <Template render={render} store={bundle.store} locale={locale} />
    </>
  )
}
