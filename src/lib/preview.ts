import 'server-only'
import type { Locale, RequestContext, StorefrontRender, StorefrontTheme } from '@/core'
import { renderPath } from '@/core/modules/pages'
import { getTheme } from '@/core/modules/store'
import { headers } from 'next/headers'
import { cache } from 'react'
import { env } from '../env'
import { PREVIEW_HEADER, PREVIEW_TOKEN } from './request'

/**
 * A merchant's preview (frontend guide 20.15, 20.24). Nothing here is cached across requests: a draft must never reach
 * a shared cache, so these loaders are not 'use cache' and the token is never a cached function's argument. React's
 * cache only makes the layout and the page share one answer within the same request.
 */
export type PreviewAnswer<T> = { kind: 'ok'; value: T } | { kind: 'invalid' } | { kind: 'failed' }

/** The token the proxy forwarded from the preview cookie, or null. */
export async function previewToken(): Promise<string | null> {
  const token = (await headers()).get(PREVIEW_HEADER)
  return token && PREVIEW_TOKEN.test(token) ? token : null
}

const ctx = (store: string, locale: Locale, previewToken: string): RequestContext => ({
  apiUrl: env.NEXT_PUBLIC_API_URL,
  store,
  locale,
  previewToken,
})

/** 401 preview_token_invalid: the link expired or was revoked; anything else: the preview could not be loaded. */
async function settle<T>(load: () => Promise<T>): Promise<PreviewAnswer<T>> {
  try {
    return { kind: 'ok', value: await load() }
  } catch (error) {
    const { status, code } = (error ?? {}) as { status?: unknown; code?: unknown }
    return status === 401 && code === 'preview_token_invalid' ? { kind: 'invalid' } : { kind: 'failed' }
  }
}

export const loadPreviewTheme = cache(
  (store: string, locale: Locale, token: string): Promise<PreviewAnswer<StorefrontTheme>> =>
    settle(() => getTheme(ctx(store, locale, token))),
)

export const loadPreviewRender = cache(
  (store: string, locale: Locale, path: string, token: string): Promise<PreviewAnswer<StorefrontRender>> =>
    settle(() => renderPath(ctx(store, locale, token), path)),
)
