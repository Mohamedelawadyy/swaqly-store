import { isProductEntity, localizedHref, type ProductEntity, type StorefrontRender, type TemplateProps } from '@/core'
import { parseCatalogQuery, type CatalogQuery } from '@/core/modules/catalog'
import { cookies, headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { localeParam } from '@/lib/locale-param'
import { env } from '@/env'
import { loadListing, loadRender, loadStoreBundle } from '@/lib/data'
import { decodeSegments } from '@/lib/path'
import { DEVICE_COOKIE } from '@/lib/request'
import { originOf } from '@/lib/origin'
import { catalogRobots, openGraph, pageMeta, productJsonLd } from '@/lib/seo'
import { loadPreviewRender, loadPreviewTheme, previewToken } from '@/lib/preview'
import { loadTheme } from '@/themes/registry'

/** Blocking, like the store layout: the page is rendered before the first byte, not streamed in hidden. */
export const instant = false

type Params = Promise<{ locale: string; store: string; path?: string[] }>
type SearchParams = Promise<Record<string, string | string[] | undefined>>

export default function StorefrontPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  return <PageContent params={params} searchParams={searchParams} />
}

async function PageContent({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const { locale: raw, store: rawStore, path: segments } = await params
  const locale = localeParam(raw)
  const store = decodeURIComponent(rawStore)
  const path = decodeSegments(segments)
  // A malformed escape such as `/products/%` names no page; without this it is a 500.
  if (path === null) notFound()
  const [loadedBundle, loadedRender, token] = await Promise.all([
    loadStoreBundle(store, locale),
    loadRender(store, locale, path),
    previewToken(),
  ])
  // The store layout shows the platform's page for these.
  if (!loadedBundle.ok || !loadedRender.ok) return null
  let bundle = loadedBundle.value
  let render = loadedRender.value
  // A preview: the same draft theme the layout drew (one answer per request), and the page as the draft shows it.
  // When the theme cannot be previewed, the layout showed the published store, and so does the page.
  if (token) {
    const draft = await loadPreviewTheme(store, locale, token)
    if (draft.kind === 'ok') {
      bundle = { ...bundle, theme: draft.value }
      const page = await loadPreviewRender(store, locale, path, token)
      if (page.kind === 'ok') render = page.value
    }
  }
  // The layout's answer, not render's: both may come from caches of different ages mid-publish,
  // and a template must match the stylesheet and shell the layout drew.
  const mod = await loadTheme(bundle.theme.theme.key)
  const own = mod.templates[render.type]
  const Template = own ?? mod.templates.not_found
  if (!Template) return null
  const origin = await requestOrigin()
  const entity: StorefrontRender['entity'] | ProductEntity = render.entity
  const product = own && isProductEntity(entity) ? entity : null

  // Only the catalogue reads the query and the device cookie, so every other page stays as it was.
  let catalogue: Pick<TemplateProps, 'listing' | 'browser'> = {}
  let query: CatalogQuery | null = null
  if (own && render.http_status === 200 && (render.type === 'category' || render.type === 'search')) {
    query = parseCatalogQuery(await searchParams, { reviews: bundle.store.reviews?.enabled !== false })
    const category = render.type === 'category' && entity?.type === 'category' ? entity : null
    const [listing, jar] = await Promise.all([loadListing(store, locale, { category, query }), cookies()])
    catalogue = {
      listing,
      browser: { apiUrl: env.NEXT_PUBLIC_API_URL, store, deviceId: jar.get(DEVICE_COOKIE)?.value ?? null },
    }
  }
  // A product page's reviews call the API from the browser; no cookie is read, so the page stays cached as it was.
  if (product && render.http_status === 200)
    catalogue = { browser: { apiUrl: env.NEXT_PUBLIC_API_URL, store, deviceId: null } }
  const meta = pageMeta(render, bundle.store.name, locale, query)
  const robots = catalogRobots(render, query, origin, locale)
  const missing = render.http_status === 404 || !own
  return (
    <>
      {/* A 404 or a page this theme cannot draw yet (shown as not found): kept out of search engines. A search or a
          filtered list: kept out too, its links still followed. */}
      {missing ? (
        <meta name="robots" content="noindex" />
      ) : robots.noindex ? (
        <meta name="robots" content="noindex, follow" />
      ) : null}
      {!missing && robots.canonical ? <link rel="canonical" href={robots.canonical} /> : null}
      <title>{meta.title}</title>
      {meta.description ? <meta name="description" content={meta.description} /> : null}
      {/* What a shared link shows (WhatsApp, Facebook, X); a missing page gets none. */}
      {missing
        ? null
        : openGraph({
            render,
            store: bundle.store,
            theme: bundle.theme,
            locale,
            url: origin + localizedHref(locale, path),
            title: meta.title,
            description: meta.description,
          }).map((tag) =>
            tag.property ? (
              <meta key={tag.property} property={tag.property} content={tag.content} />
            ) : (
              <meta key={tag.name} name={tag.name} content={tag.content} />
            ),
          )}
      {product ? (
        // The one place outside the theme's rich text that writes raw HTML: productJsonLd escapes every "<".
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: productJsonLd(product, origin + localizedHref(locale, path)) }}
        />
      ) : null}
      <link rel="alternate" hrefLang="ar" href={origin + localizedHref('ar', path)} />
      <link rel="alternate" hrefLang="en" href={origin + localizedHref('en', path)} />
      <link rel="alternate" hrefLang="x-default" href={origin + localizedHref('ar', path)} />
      <Template render={render} store={bundle.store} locale={locale} categories={bundle.categories} {...catalogue} />
    </>
  )
}

/** The site's own address (the store's domain), for absolute hreflang links. */
async function requestOrigin(): Promise<string> {
  return originOf(await headers())
}
