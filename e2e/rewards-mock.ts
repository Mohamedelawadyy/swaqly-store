import type { Page } from '@playwright/test'
import { getResponse } from 'msw'
import { resetRewardsMocks, rewardsHandlers } from '../src/core/modules/account/rewards.mocks'
import { resetReviewMocks, reviewHandlers } from '../src/core/modules/reviews/reviews.mocks'

/**
 * Points, credit, invites and reviews are called from the browser, which the server's MSW never sees: answer them here
 * with the very handlers the dev server and the unit tests use (rewards.mocks.ts, reviews.mocks.ts: a product's reviews,
 * helpful and report too). Fresh state for every page.
 */
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, PATCH, DELETE' }
const OURS = /\/storefront\/(me\/(loyalty|points|wallet)|reviews|products\/[^/]+\/reviews)(\/|$|\?)/
const HANDLERS = [...rewardsHandlers, ...reviewHandlers]

export async function mockRewards(page: Page): Promise<void> {
  resetRewardsMocks()
  resetReviewMocks()
  await page.route(
    (url) => OURS.test(url.pathname),
    async (route) => {
      const asked = route.request()
      if (asked.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
      const hasBody = !['GET', 'HEAD', 'DELETE'].includes(asked.method())
      const request = new Request(asked.url(), {
        method: asked.method(),
        headers: await asked.allHeaders(),
        body: hasBody ? new Uint8Array(asked.postDataBuffer() ?? []) : undefined,
      })
      const answer = await getResponse(HANDLERS, request)
      if (!answer) return route.fallback()
      await route.fulfill({
        status: answer.status,
        headers: { ...cors, 'content-type': answer.headers.get('content-type') ?? 'application/json' },
        body: Buffer.from(await answer.arrayBuffer()),
      })
    },
  )
}
