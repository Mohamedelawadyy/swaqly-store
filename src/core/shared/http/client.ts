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
  meta?: unknown
}

/** Next's fetch extension; typed here so core needs no Next types. */
type NextFetchInit = RequestInit & { next?: { tags?: string[]; revalidate?: number | false } }

export async function storefrontGet<T>(
  ctx: RequestContext,
  path: string,
  query?: Record<string, string> | [string, string][],
  opts: FetchOptions = {},
): Promise<{ data: T; status: number; meta?: unknown }> {
  const url = new URL(ctx.apiUrl.replace(/\/$/, '') + path)
  // Pairs may repeat a key (fields[material][]=a&fields[material][]=b); a record cannot.
  for (const [key, value] of Array.isArray(query) ? query : Object.entries(query ?? {})) url.searchParams.append(key, value)

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': ctx.locale,
    'X-Store': ctx.store,
  }
  if (ctx.deviceId) headers['X-Device-Id'] = ctx.deviceId
  // Frontend guide 20.15: the header, never the address (it would end up in logs and caches keyed by URL).
  if (ctx.previewToken) headers['X-Preview-Token'] = ctx.previewToken

  // No fetch-cache options by default: the caller's 'use cache' owns caching, under the answer's cache_tags. A fetch
  // cache entry under its own tags would outlive revalidateTag(product:…) and be cached again.
  const init: NextFetchInit = { headers }
  if (ctx.previewToken || opts.noStore) init.cache = 'no-store'
  else if (opts.tags || opts.revalidate !== undefined) {
    init.next = { ...(opts.tags ? { tags: opts.tags } : {}), ...(opts.revalidate !== undefined ? { revalidate: opts.revalidate } : {}) }
  }

  let response: Response
  try {
    response = await fetch(url, init)
  } catch {
    throw new ApiError(0, 'network', 'network')
  }

  const body = await response.json().then(
    (json) => json as Envelope<T>,
    () => null,
  )

  const allowed = response.ok || (opts.allowStatus ?? []).includes(response.status)
  if (!allowed || !body || body.data === null || body.data === undefined) {
    throw new ApiError(response.status, body?.code ?? 'http_error', body?.message ?? response.statusText, body?.errors ?? null)
  }
  return { data: body.data, status: response.status, ...(body.meta !== undefined ? { meta: body.meta } : {}) }
}
