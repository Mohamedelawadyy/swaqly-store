import type { Locale, PublicStore, StorefrontRender, ThemeModule } from '@/core'

/**
 * A page this store does not have (/menu outside a restaurant, /book outside a services store): the theme's
 * not-found page, kept out of search engines, as for an unknown product (streamed, so the
 * status is already 200, spec 2026-12-12 §14).
 */
export function ThemeMissing({ mod, store, locale }: { mod: ThemeModule; store: PublicStore; locale: Locale }) {
  const NotFound = mod.templates.not_found
  // Not-found templates draw from the language only; the render they are typed with has nothing to say here.
  const render = { type: 'not_found', http_status: 404 } as unknown as StorefrontRender
  return (
    <>
      <meta name="robots" content="noindex" />
      {NotFound ? <NotFound render={render} store={store} locale={locale} /> : null}
    </>
  )
}
