import { cssVarsToStyleTag, STORE_META, styleKey } from '@/core'
import { CART_LIMIT_META } from '@/core/modules/cart'
import { localeParam } from '@/lib/locale-param'
import type { ReactNode } from 'react'
import { loadStoreBundle } from '@/lib/data'
import { loadPreviewTheme, previewToken } from '@/lib/preview'
import { PreviewBar, type PreviewState } from '@/platform-ui/preview/preview-bar'
import { loadThemeShell } from '@/themes/shell-registry'
import { StoreUnavailable } from './store-unavailable'

/**
 * Blocking: a store has no useful static shell, so the whole page is rendered before the first byte. Its content is
 * then in the HTML itself, visible without JavaScript and to crawlers that do not run it.
 */
export const instant = false

type Params = Promise<{ locale: string; store: string }>

/** Not async: the store is only known per request, so the themed shell is rendered per request. */
export default function StoreLayout({ children, params }: { children: ReactNode; params: Params }) {
  return <ThemedShell params={params}>{children}</ThemedShell>
}

async function ThemedShell({ children, params }: { children: ReactNode; params: Params }) {
  const { locale: raw, store } = await params
  const locale = localeParam(raw)
  const slug = decodeURIComponent(store)
  const [loaded, token] = await Promise.all([loadStoreBundle(slug, locale), previewToken()])
  // An unknown, suspended or closed store, or the backend down: the platform's page instead of the store's.
  if (!loaded.ok) return <StoreUnavailable problem={loaded.problem} locale={locale} />
  let bundle = loaded.value
  // A merchant's preview: the draft theme (never cached), or the published one with a notice when it cannot be shown.
  let preview: PreviewState | null = null
  if (token) {
    const draft = await loadPreviewTheme(slug, locale, token)
    if (draft.kind === 'ok') {
      bundle = { ...bundle, theme: draft.value }
      preview =
        draft.value.preview_kind === 'catalog_version'
          ? { kind: 'catalog_version', name: draft.value.theme.name[locale], version: draft.value.version.version }
          : { kind: 'store_theme' }
    } else preview = { kind: draft.kind }
  }
  const mod = await loadThemeShell(bundle.theme.theme.key)
  const { Layout } = mod
  const tokens = cssVarsToStyleTag({ ...mod.tokens(bundle.theme), ...mod.platformTokens(bundle.theme) })
  return (
    <>
      {/* The browser keys carts and sign-ins by it where one address shows many stores (storageScope). */}
      <meta name={STORE_META} content={slug} />
      {/* The store's most of one product or option in a cart (reply §1.6): every «add» on the page keeps to it. */}
      {bundle.store.order_protection?.max_quantity_per_item ? (
        <meta name={CART_LIMIT_META} content={String(bundle.store.order_protection.max_quantity_per_item)} />
      ) : null}
      <link rel="stylesheet" href={mod.stylesheet.href} precedence="theme" />
      {mod.fontPreloads(bundle.theme).map((font) => (
        <link key={font.href} rel="preload" as="font" type={font.type} href={font.href} crossOrigin="" />
      ))}
      <style precedence="theme-tokens" href={`tokens-${styleKey(tokens)}`}>
        {tokens}
      </style>
      {preview ? <PreviewBar state={preview} locale={locale} /> : null}
      <Layout theme={bundle.theme} store={bundle.store} categories={bundle.categories} locale={locale}>
        {children}
      </Layout>
    </>
  )
}
