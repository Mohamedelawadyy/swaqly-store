import type { RequestContext } from '../../shared/http/request-context'

/*
 * One storefront call from the browser (CORS is open). Not storefrontGet: checkout needs the error bodies as they are
 * (out_of_stock carries objects, otp_invalid carries attempts_left), and must never throw into the page.
 */

/** status 0 + code 'network': nothing came back. code 'bad_answer': a 2xx we cannot use. */
export type CallFailure = { ok: false; status: number; code: string; message: string; errors: unknown }
export type CallResult<T> = { ok: true; status: number; data: T } | CallFailure

export async function storefrontCall<T>(
  ctx: RequestContext,
  method: 'GET' | 'POST',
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
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'

  let response: Response
  try {
    response = await fetch(`${ctx.apiUrl.replace(/\/$/, '')}/storefront${path}`, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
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
  } | null
  if (response.ok && options.accept(envelope?.data)) return { ok: true, status: response.status, data: envelope!.data as T }
  return {
    ok: false,
    status: response.status,
    code: response.ok ? 'bad_answer' : (envelope?.code ?? 'http_error'),
    message: envelope?.message ?? '',
    errors: envelope?.errors ?? null,
  }
}

export const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
