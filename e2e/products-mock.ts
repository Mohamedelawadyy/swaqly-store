import type { Page, Request } from '@playwright/test'
import { answerProducts } from '../src/core/modules/catalog/catalog.mocks'

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET' }

/**
 * "Show more" asks the backend from the browser, which the server's MSW never sees: answer it here from the same demo
 * catalogue. Returns the requests, to check what was sent.
 */
export async function mockProducts(page: Page, opts: { fail?: boolean } = {}): Promise<Request[]> {
  const seen: Request[] = []
  await page.route('**/storefront/products?**', async (route) => {
    const request = route.request()
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    seen.push(request)
    if (opts.fail) return route.abort()
    const answer = answerProducts(new URL(request.url()).searchParams)
    await route.fulfill({ status: answer.status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(answer.body) })
  })
  return seen
}
