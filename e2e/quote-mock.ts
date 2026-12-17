import type { Page, Request } from '@playwright/test'
import { mockQuote } from '../src/core/modules/checkout/mock-pricing'

/**
 * The browser asks the backend for prices itself, which the server's MSW never sees: answer it here, with the same
 * fake pricing the unit tests use. Returns the requests, to check what was sent.
 */
export async function mockQuotes(page: Page): Promise<Request[]> {
  const seen: Request[] = []
  await page.route('**/storefront/checkout/quote', async (route) => {
    const request = route.request()
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    seen.push(request)
    // The demo session prices with its credit (use_credit), like the dev server.
    const answer = mockQuote(request.postDataJSON(), { signedIn: request.headers()['authorization'] === 'Bearer demo-session' })
    await route.fulfill({ status: answer.status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(answer.body) })
  })
  return seen
}

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' }
