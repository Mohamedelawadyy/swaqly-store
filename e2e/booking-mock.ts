import type { Page } from '@playwright/test'

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST' }

/** The one start a mocked day offers: 08:00 UTC. */
export const startOf = (date: string) => `${date}T08:00:00Z`

/** The booking API, called from the browser: every day asked for is open, with one available start. */
export async function mockServices(page: Page): Promise<void> {
  await page.route(/\/storefront\/services\/[^/]+\/(dates|availability)\?/, (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    const url = new URL(route.request().url())
    const reply = (data: unknown) =>
      route.fulfill({
        status: 200,
        headers: { ...cors, 'content-type': 'application/json' },
        body: JSON.stringify({ success: true, message: 'ok', data, errors: null, code: null }),
      })
    if (url.pathname.endsWith('/availability')) {
      const date = url.searchParams.get('date')!
      const start = { starts_at: startOf(date), ends_at: `${date}T09:00:00Z`, state: 'available', resources: null }
      return reply({ date, time_zone: 'Africa/Cairo', step_minutes: 60, starts: [start] })
    }
    const from = url.searchParams.get('from')!
    const to = url.searchParams.get('to')!
    const dates: { date: string; state: 'open' }[] = []
    for (let at = Date.parse(from); at <= Date.parse(to); at += 86_400_000) {
      dates.push({ date: new Date(at).toISOString().slice(0, 10), state: 'open' })
    }
    return reply({ from, to, time_zone: 'Africa/Cairo', dates })
  })
}
