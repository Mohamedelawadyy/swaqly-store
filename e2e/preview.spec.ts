import { expect, test, type Page } from '@playwright/test'

const DRAFT = 'pv1.demo.theme.sig'
const CATALOG = 'pv1.demo.catalog.sig'
const EXPIRED = 'pv1.demo.expired.sig'

const primary = (page: Page) =>
  page
    .evaluate(() =>
      // Mid-navigation there may be no document element yet: an empty answer, so a poll simply asks again.
      document.documentElement
        ? getComputedStyle(document.documentElement).getPropertyValue('--primary').trim().toLowerCase()
        : '',
    )
    .catch(() => '')
const bar = (page: Page) => page.getByRole('region', { name: 'المعاينة' })

test.describe('preview mode', () => {
  test("a preview link shows the theme's drafts, without the token in the address, and stays on other pages", async ({
    page,
  }) => {
    const first = await page.goto(`/?preview_token=${DRAFT}`)
    expect(new URL(page.url()).search).toBe('')
    await expect(bar(page)).toContainText('معاينة: مش منشور')
    expect(await primary(page)).toBe('#7c3aed')
    expect(first?.headers()['x-robots-tag']).toBe('noindex, nofollow')
    expect(first?.headers()['cache-control']).toContain('no-store')

    await page.goto('/products/basic-t-shirt')
    await expect(bar(page)).toContainText('معاينة: مش منشور')
    expect(await primary(page)).toBe('#7c3aed')
  })

  test('leaving goes back to the same page, published', async ({ page }) => {
    await page.goto(`/products/basic-t-shirt?preview_token=${DRAFT}`)
    await page.getByRole('button', { name: 'اخرج من المعاينة' }).click()
    // The address is the same before and after, so wait for the published colour itself, not for the URL.
    await expect.poll(() => primary(page)).toBe('#0f766e')
    await expect(bar(page)).toHaveCount(0)
    expect(new URL(page.url()).pathname).toBe('/products/basic-t-shirt')
  })

  test('a catalogue version names itself', async ({ page }) => {
    await page.goto(`/?preview_token=${CATALOG}`)
    await expect(bar(page)).toContainText('بتعاين قالب سوقلي الأساسي 2.0.0: لسه ماتضافش')
  })

  test('an expired link: the published store with a notice, and the next page has no bar', async ({ page }) => {
    await page.goto(`/?preview_token=${EXPIRED}`)
    await expect(bar(page)).toContainText('رابط المعاينة خلص: افتحه تاني من لوحة التحكم')
    expect(await primary(page)).toBe('#0f766e')
    await expect.poll(async () => (await page.context().cookies()).some((c) => c.name === 'sq_preview')).toBe(false)
    await page.reload()
    await expect(bar(page)).toHaveCount(0)
  })

  test('no preview: no bar, and the page is indexable', async ({ page }) => {
    const res = await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(bar(page)).toHaveCount(0)
    expect(res?.headers()['x-robots-tag']).toBeUndefined()
  })
})

test.describe('preview mode without JavaScript', () => {
  // Store pages stream their content behind Suspense, so a browser with scripts off shows none of it (not this feature's
  // doing). What matters here is that leaving needs no script: the bar's form is in the HTML, and posting it works.
  test('the leave button is a plain form in the HTML, and posting it drops the cookie and comes back', async ({
    request,
  }) => {
    const html = await (await request.get(`/products/basic-t-shirt?preview_token=${DRAFT}`)).text()
    expect(html).toMatch(
      /<form action="\/api\/preview" method="post"><button type="submit"[^>]*>اخرج من المعاينة<\/button>/,
    )
    const res = await request.post('/api/preview', {
      headers: { referer: 'http://localhost:3210/products/basic-t-shirt' },
      maxRedirects: 0,
    })
    expect(res.status()).toBe(303)
    expect(res.headers()['location']).toBe('/products/basic-t-shirt')
    expect(res.headers()['set-cookie']).toMatch(/sq_preview=;/)
  })
})
