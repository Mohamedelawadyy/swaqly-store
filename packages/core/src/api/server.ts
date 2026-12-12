import type { PublicStore, StorefrontRender, StorefrontTheme } from '../contract'
import { ApiError } from './errors'
import type { RequestContext } from './request-context'

export interface FetchOptions {
  tags?: string[]
  /** Seconds; false = cache until a tag is revalidated. */
  revalidate?: number | false
  noStore?: boolean
  /** Statuses whose body is still the answer (render answers 404 with a not_found page). */
  allowStatus?: number[]
}

interface Envelope<T> {
  success: boolean
  message: string
  data: T
  errors: Record<string, string[]> | null
  code: string | null
}

const DEFAULT_REVALIDATE = 3600

/** Next's fetch extension; typed here so core needs no Next types. */
type NextFetchInit = RequestInit & { next?: { tags?: string[]; revalidate?: number | false } }

export async function storefrontGet<T>(
  ctx: RequestContext,
  path: string,
  query?: Record<string, string>,
  opts: FetchOptions = {},
): Promise<{ data: T; status: number }> {
  const url = new URL(ctx.apiUrl.replace(/\/$/, '') + path)
  for (const [key, value] of Object.entries(query ?? {})) url.searchParams.set(key, value)
  if (ctx.previewToken) url.searchParams.set('preview_token', ctx.previewToken)

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': ctx.locale,
    'X-Store': ctx.store,
  }
  if (ctx.deviceId) headers['X-Device-Id'] = ctx.deviceId

  const init: NextFetchInit = { headers }
  if (ctx.previewToken || opts.noStore) init.cache = 'no-store'
  else init.next = { tags: opts.tags ?? [`store:${ctx.store}`], revalidate: opts.revalidate ?? DEFAULT_REVALIDATE }

  let response: Response
  try {
    response = await fetch(url, init)
  } catch {
    throw new ApiError(0, 'network', 'network')
  }

  let body: Envelope<T> | null = null
  try {
    body = (await response.json()) as Envelope<T>
  } catch {
    body = null
  }

  const allowed = response.ok || (opts.allowStatus ?? []).includes(response.status)
  if (!allowed || !body || body.data === null || body.data === undefined) {
    throw new ApiError(response.status, body?.code ?? 'http_error', body?.message ?? response.statusText, body?.errors ?? null)
  }
  return { data: body.data, status: response.status }
}

export const getStore = (ctx: RequestContext) =>
  storefrontGet<PublicStore>(ctx, '/storefront/store').then((r) => r.data)

export const getTheme = (ctx: RequestContext) =>
  storefrontGet<StorefrontTheme>(ctx, '/storefront/theme').then((r) => r.data)

export const renderPath = (ctx: RequestContext, path: string) =>
  storefrontGet<StorefrontRender>(ctx, '/storefront/render', { path }, { allowStatus: [404] }).then((r) => r.data)
