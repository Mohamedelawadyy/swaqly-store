import { http, HttpResponse, type HttpHandler } from 'msw'
import type { CartLine } from '../../contract'
import { apiUrl } from '../../mocks/http'
import { mockQuote } from './mock-pricing'

export const checkoutHandlers: HttpHandler[] = [
  http.post(apiUrl('/checkout/quote'), async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { items: CartLine[]; coupon_code?: string | null }
    const answer = mockQuote(body)
    return HttpResponse.json(answer.body as Record<string, unknown>, { status: answer.status })
  }),
]
