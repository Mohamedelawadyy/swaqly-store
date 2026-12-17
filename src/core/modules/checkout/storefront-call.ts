import type { RequestContext } from '../../shared/http/request-context'

/*
 * One storefront call from the browser (CORS is open). Not storefrontGet: checkout needs the error bodies as they are
 * (out_of_stock carries objects, otp_invalid carries attempts_left), and must never throw into the page.
 */

/** status 0 + code 'network': nothing came back. code 'bad_answer': a 2xx we cannot use. */
export type CallFailure = { ok: false; status: number; code: string; message: string; errors: unknown }
/** meta: the list's pages, when the answer is a page of a list. */
export type CallResult<T> = { ok: true; status: number; data: T; meta?: PageInfo } | CallFailure
export type PageInfo = { current_page: number; per_page: number; total: number; last_page: number }

export async function storefrontCall<T>(
  ctx: RequestContext,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  options: {
    body?: unknown
    headers?: Record<string, string>
    signal?: AbortSignal
    accept: (data: unknown) => data is T
  },
): Promise<CallResult<T>> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': ctx.locale,
    'X-Store': ctx.store,
    ...options.headers,
  }
  if (ctx.deviceId) headers['X-Device-Id'] = ctx.deviceId
  // FormData (a photo upload): the browser sets the multipart type with its boundary.
  const form = typeof FormData !== 'undefined' && options.body instanceof FormData
  if (options.body !== undefined && !form) headers['Content-Type'] = 'application/json'

  let response: Response
  try {
    response = await fetch(`${ctx.apiUrl.replace(/\/$/, '')}/storefront${path}`, {
      method,
      headers,
      body: options.body === undefined ? undefined : form ? (options.body as FormData) : JSON.stringify(options.body),
      signal: options.signal,
    })
  } catch {
    return { ok: false, status: 0, code: 'network', message: '', errors: null }
  }

  const envelope = (await response.json().catch(() => null)) as {
    data?: unknown
    message?: string
    code?: string | null
    errors?: unknown
    meta?: unknown
  } | null
  if (response.ok && options.accept(envelope?.data)) {
    const meta = isPageInfo(envelope?.meta) ? envelope.meta : undefined
    return meta ? { ok: true, status: response.status, data: envelope!.data as T, meta } : { ok: true, status: response.status, data: envelope!.data as T }
  }
  return {
    ok: false,
    status: response.status,
    code: response.ok ? 'bad_answer' : (envelope?.code ?? 'http_error'),
    message: envelope?.message ?? '',
    errors: envelope?.errors ?? null,
  }
}

export const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

const isPageInfo = (value: unknown): value is PageInfo =>
  isObject(value) && ['current_page', 'per_page', 'total', 'last_page'].every((k) => typeof value[k] === 'number')
