import 'server-only'
import type { Category, Locale, PublicStore, RequestContext, StorefrontRender, StorefrontTheme } from '@souqly/core'
import { getCategories } from '@souqly/core/modules/catalog'
import { renderPath } from '@souqly/core/modules/pages'
import { getStore, getTheme } from '@souqly/core/modules/store'
import { cacheLife, cacheTag } from 'next/cache'
import { env } from '../env'
import { storeProblem, type StoreProblem } from './store-errors'

const ctx = (store: string, locale: Locale): RequestContext => ({ apiUrl: env.NEXT_PUBLIC_API_URL, store, locale })

/**
 * A store that cannot be shown comes back as a value, not an error: an error thrown inside 'use cache' reaches the page
 * stream even when the caller catches it. It is cached for seconds only, so a store that comes back shows at once and
 * a flood of unknown hosts costs one backend round per minute, not three calls a request.
 */
export type Loaded<T> = { ok: true; value: T } | { ok: false; problem: StoreProblem }

function failed(error: unknown): Loaded<never> {
  const problem = storeProblem(error) // anything else is a bug: rethrown
  cacheLife('seconds')
  return { ok: false, problem }
}

export interface StoreBundle {
  store: PublicStore
  theme: StorefrontTheme
  categories: Category[]
}

/**
 * What every page of a store needs, cached under the tags the backend gave (store:{id}, theme:{id}, …) so its signed
 * notification clears exactly this; `site:{host}` too, to clear one site by hand.
 */
export async function loadStoreBundle(store: string, locale: Locale): Promise<Loaded<StoreBundle>> {
  'use cache'
  cacheTag(`site:${store}`)
  const c = ctx(store, locale)
  let storeInfo: PublicStore, theme: StorefrontTheme, categories: Category[]
  try {
    ;[storeInfo, theme, categories] = await Promise.all([
      getStore(c),
      getTheme(c),
      getCategories(c),
    ])
  } catch (error) {
    return failed(error)
  }
  cacheLife('hours')
  cacheTag(...theme.cache_tags, 'categories:top')
  return { ok: true, value: { store: storeInfo, theme, categories: categories.filter((x) => x.is_active) } }
}

/** One storefront path, cached under the tags its answer names (template, products, categories, grids…). */
export async function loadRender(store: string, locale: Locale, path: string): Promise<Loaded<StorefrontRender>> {
  'use cache'
  cacheTag(`site:${store}`)
  let render: StorefrontRender
  try {
    render = await renderPath(ctx(store, locale), path)
  } catch (error) {
    return failed(error)
  }
  cacheLife('hours')
  cacheTag(...render.cache_tags)
  return { ok: true, value: render }
}
