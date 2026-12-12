import { cssVarsToStyleTag, type Locale } from '@souqly/core'
import { Suspense, type ReactNode } from 'react'
import { loadStoreBundle } from '../../../lib/data'
import { loadTheme } from '../../../lib/theme-registry'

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
  const locale: Locale = raw === 'en' ? 'en' : 'ar'
  const bundle = await loadStoreBundle(decodeURIComponent(store), locale)
  const mod = await loadTheme(bundle.theme.theme.key)
  const { Layout } = mod
  return (
    <>
      <link rel="stylesheet" href={mod.stylesheet.href} precedence="theme" />
      {mod.fontPreloads(bundle.theme).map((font) => (
        <link key={font.href} rel="preload" as="font" type={font.type} href={font.href} crossOrigin="" />
      ))}
      <style precedence="theme-tokens" href={`tokens-${bundle.theme.revision}`}>
        {cssVarsToStyleTag(mod.tokens(bundle.theme))}
      </style>
      <Layout theme={bundle.theme} store={bundle.store} categories={bundle.categories} locale={locale}>
        {children}
      </Layout>
    </>
  )
}
