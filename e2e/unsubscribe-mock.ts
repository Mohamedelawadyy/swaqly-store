import type { Page, Route } from '@playwright/test'

/** The unsubscribe page calls the backend from the browser: answer it here, like marketing.mocks.ts. */
export const SUBSCRIBED = 'unsub-demo-on'
export const UNSUBSCRIBED = 'unsub-demo-off'

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST' }
const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) })
const state = (on: boolean) => ({ marketing_consent: on, marketing_consent_source: 'shopper', marketing_consent_changed_at: '2026-11-23T15:20:00Z' })

/** Returns the POSTs, to check that opening the link alone stops nothing. */
export async function mockUnsubscribe(page: Page): Promise<string[]> {
  const posts: string[] = []
  await page.route('**/storefront/unsubscribe/*', (route) => {
    const request = route.request()
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    const token = decodeURIComponent(new URL(request.url()).pathname.split('/').pop() ?? '')
    if (token !== SUBSCRIBED && token !== UNSUBSCRIBED) {
      return json(route, 404, { success: false, message: 'x', data: null, errors: null, code: 'unsubscribe_link_invalid' })
    }
    if (request.method() === 'POST') {
      posts.push(token)
      return json(route, 200, { success: true, message: 'ok', data: state(false), errors: null, code: null })
    }
    return json(route, 200, { success: true, message: 'ok', data: state(token === SUBSCRIBED), errors: null, code: null })
  })
  return posts
}
