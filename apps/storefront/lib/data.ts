import 'server-only'
import type { Category, Locale, PublicStore, RequestContext, StorefrontRender, StorefrontTheme } from '@souqly/core'
import { getStore, getTheme, renderPath, storefrontGet } from '@souqly/core/api/server'
import { cacheLife, cacheTag } from 'next/cache'
import { env } from '../env'

const ctx = (store: string, locale: Locale): RequestContext => ({ apiUrl: env.NEXT_PUBLIC_API_URL, store, locale })

export interface StoreBundle {
  store: PublicStore
  theme: StorefrontTheme
  categories: Category[]
}

/**
 * What every page of a store needs, cached under the tags the backend gave (store:{id}, theme:{id}, …) so its signed
 * notification clears exactly this; `site:{host}` too, to clear one site by hand.
 */
export async function loadStoreBundle(store: string, locale: Locale): Promise<StoreBundle> {
  'use cache'
  cacheLife('hours')
  const c = ctx(store, locale)
  const [storeInfo, theme, categories] = await Promise.all([
    getStore(c),
    getTheme(c),
    storefrontGet<Category[]>(c, '/storefront/categories').then((r) => r.data),
  ])
  cacheTag(`site:${store}`, ...theme.cache_tags, 'categories:top')
  return { store: storeInfo, theme, categories: categories.filter((x) => x.is_active) }
}

/** One storefront path, cached under the tags its answer names (template, products, categories, grids…). */
export async function loadRender(store: string, locale: Locale, path: string): Promise<StorefrontRender> {
  'use cache'
  cacheLife('hours')
  const render = await renderPath(ctx(store, locale), path)
  cacheTag(`site:${store}`, ...render.cache_tags)
  return render
}
