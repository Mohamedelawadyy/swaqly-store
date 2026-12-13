import type { CartLine, QuoteLive } from '../../contract'
import { isQuoteLive } from '../../contract/live-extensions'
import type { RequestContext } from '../../shared/http/request-context'

/*
 * POST /storefront/checkout/quote, from the browser (CORS is open). Not storefrontGet: the cart needs the error
 * bodies as they are (out_of_stock carries objects), and must never throw into the page.
 */

export type QuoteRequest = { items: CartLine[]; coupon_code?: string }

/** status 0 + code 'network': nothing came back. code 'bad_answer': a 200 we cannot draw. */
export type QuoteFailure = { ok: false; status: number; code: string; message: string; errors: unknown }
export type QuoteResult = { ok: true; quote: QuoteLive } | QuoteFailure

export async function fetchQuote(ctx: RequestContext, body: QuoteRequest, signal?: AbortSignal): Promise<QuoteResult> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'Accept-Language': ctx.locale,
    'X-Store': ctx.store,
  }
  if (ctx.deviceId) headers['X-Device-Id'] = ctx.deviceId
  const payload: QuoteRequest = { items: body.items, ...(body.coupon_code ? { coupon_code: body.coupon_code } : {}) }

  let response: Response
  try {
    response = await fetch(`${ctx.apiUrl.replace(/\/$/, '')}/storefront/checkout/quote`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal,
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
  if (response.ok && isQuoteLive(envelope?.data)) return { ok: true, quote: envelope.data }
  return {
    ok: false,
    status: response.status,
    code: response.ok ? 'bad_answer' : (envelope?.code ?? 'http_error'),
    message: envelope?.message ?? '',
    errors: envelope?.errors ?? null,
  }
}
