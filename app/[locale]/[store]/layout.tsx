import { cssVarsToStyleTag, styleKey } from '@/core'
import { localeParam } from '@/lib/locale-param'
import { Suspense, type ReactNode } from 'react'
import { loadStoreBundle } from '@/lib/data'
import { loadThemeShell } from '@/themes/shell-registry'
import { StoreUnavailable } from './store-unavailable'

type Params = Promise<{ locale: string; store: string }>

/** Not async: the store is only known per request, so the themed shell streams in behind Suspense. */
export default function StoreLayout({ children, params }: { children: ReactNode; params: Params }) {
  return (
    <Suspense fallback={null}>
      <ThemedShell params={params}>{children}</ThemedShell>
    </Suspense>
  )
}

async function ThemedShell({ children, params }: { children: ReactNode; params: Params }) {
  const { locale: raw, store } = await params
  const locale = localeParam(raw)
  const loaded = await loadStoreBundle(decodeURIComponent(store), locale)
  // An unknown, suspended or closed store, or the backend down: the platform's page instead of the store's.
  if (!loaded.ok) return <StoreUnavailable problem={loaded.problem} locale={locale} />
  const bundle = loaded.value
  const mod = await loadThemeShell(bundle.theme.theme.key)
  const { Layout } = mod
  const tokens = cssVarsToStyleTag({ ...mod.tokens(bundle.theme), ...mod.platformTokens(bundle.theme) })
  return (
    <>
      <link rel="stylesheet" href={mod.stylesheet.href} precedence="theme" />
      {mod.fontPreloads(bundle.theme).map((font) => (
        <link key={font.href} rel="preload" as="font" type={font.type} href={font.href} crossOrigin="" />
      ))}
      <style precedence="theme-tokens" href={`tokens-${styleKey(tokens)}`}>
        {tokens}
      </style>
      <Layout theme={bundle.theme} store={bundle.store} categories={bundle.categories} locale={locale}>
        {children}
      </Layout>
    </>
  )
}
