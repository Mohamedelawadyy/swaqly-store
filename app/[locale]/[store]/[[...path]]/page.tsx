import { isProductEntity, localizedHref, type ProductEntity, type StorefrontRender } from '@/core'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { localeParam } from '@/lib/locale-param'
import { Suspense } from 'react'
import { loadRender, loadStoreBundle } from '@/lib/data'
import { decodeSegments } from '@/lib/path'
import { pageMeta, productJsonLd } from '@/lib/seo'
import { loadTheme } from '@/themes/registry'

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
  const locale = localeParam(raw)
  const store = decodeURIComponent(rawStore)
  const path = decodeSegments(segments)
  // A malformed escape such as `/products/%` names no page; without this it is a 500.
  if (path === null) notFound()
  const [loadedBundle, loadedRender] = await Promise.all([loadStoreBundle(store, locale), loadRender(store, locale, path)])
  // The store layout shows the platform's page for these.
  if (!loadedBundle.ok || !loadedRender.ok) return null
  const bundle = loadedBundle.value
  const render = loadedRender.value
  // The layout's answer, not render's: both may come from caches of different ages mid-publish,
  // and a template must match the stylesheet and shell the layout drew.
  const mod = await loadTheme(bundle.theme.theme.key)
  const own = mod.templates[render.type]
  const Template = own ?? mod.templates.not_found
  if (!Template) return null
  const origin = await requestOrigin()
  const meta = pageMeta(render, bundle.store.name, locale)
  const entity: StorefrontRender['entity'] | ProductEntity = render.entity
  const product = own && isProductEntity(entity) ? entity : null
  return (
    <>
      {/* A 404, or a page this theme cannot draw yet (shown as not found): kept out of search engines. */}
      {render.http_status === 404 || !own ? <meta name="robots" content="noindex" /> : null}
      <title>{meta.title}</title>
      {meta.description ? <meta name="description" content={meta.description} /> : null}
      {product ? (
        // The one place outside the theme's rich text that writes raw HTML: productJsonLd escapes every "<".
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: productJsonLd(product, origin + localizedHref(locale, path)) }} />
      ) : null}
      <link rel="alternate" hrefLang="ar" href={origin + localizedHref('ar', path)} />
      <link rel="alternate" hrefLang="en" href={origin + localizedHref('en', path)} />
      <link rel="alternate" hrefLang="x-default" href={origin + localizedHref('ar', path)} />
      <Template render={render} store={bundle.store} locale={locale} />
    </>
  )
}

/** The site's own address (the store's domain), for absolute hreflang links. */
async function requestOrigin(): Promise<string> {
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? ''
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)
  const proto = h.get('x-forwarded-proto') ?? (local ? 'http' : 'https')
  return `${proto}://${host}`
}
