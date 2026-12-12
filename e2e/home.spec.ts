import { expect, test } from '@playwright/test'

test.describe('home page', () => {
  test('Arabic, right to left, with the demo content and no console errors', async ({ page }) => {
    const errors: string[] = []
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('أهلًا بك في متجرنا')
    await expect(page.getByRole('article')).toHaveCount(6)
    expect(errors).toEqual([])
  })

  test('English, left to right', async ({ page }) => {
    await page.goto('/en')
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome to our store')
  })

  test('one theme stylesheet only', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('link[rel="stylesheet"][href^="/themes/"]')).toHaveCount(1)
  })

  test('keyboard focus is visible', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.keyboard.press('Tab')
    const outline = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle)
    expect(outline).not.toBe('none')
  })

  test('an unknown page shows the not-found page and is not indexed', async ({ page }) => {
    await page.goto('/nothing-here')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('الصفحة دي مش موجودة')
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  })
})

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('menu opens, closes with Escape and gives focus back', async ({ page }) => {
    await page.goto('/')
    const menu = page.getByRole('button', { name: 'القائمة' })
    await expect(menu).toBeVisible()
    await menu.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('link', { name: 'رجالي' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(menu).toBeFocused()
  })

  test('the desktop navigation is hidden', async ({ page }) => {
    await page.goto('/')
    // includeHidden: a hidden nav is not in the accessibility tree, and without it first() picks the footer's.
    const headerNav = page.locator('header').getByRole('navigation', { name: 'الأقسام', includeHidden: true })
    await expect(headerNav).toHaveCount(1)
    await expect(headerNav).toBeHidden()
  })
})

test.describe('stores, errors and search engines', () => {
  test('a path the proxy skips cannot draw another store', async ({ request }) => {
    for (const path of ['/themes/other-store', '/api/other-store', '/favicon.icox/other-store']) {
      const res = await request.get(path)
      expect(res.status(), path).toBe(404)
      expect(await res.text(), path).not.toContain('متجر النيل')
    }
  })

  test('a path with a malformed escape is not found, not a server error', async ({ request }) => {
    for (const path of ['/products/%', '/products/%E0%A4%A']) {
      expect((await request.get(path)).status(), path).toBe(404)
    }
  })

  test('a path longer than the backend accepts is not found', async ({ request }) => {
    expect((await request.get('/' + 'a'.repeat(600))).status()).toBe(404)
  })

  test('an unknown store shows the platform "store not found" page, not indexed', async ({ request }) => {
    const html = await (await request.get('/', { headers: { host: 'ghost-shop.test' } })).text()
    expect(html).toContain('المتجر غير موجود')
    expect(html).toContain('<meta name="robots" content="noindex"/>')
  })

  test('a suspended store, or the backend down, shows "temporarily unavailable"', async ({ request }) => {
    for (const host of ['closed-shop.test', 'down-shop.test']) {
      const html = await (await request.get('/', { headers: { host } })).text()
      expect(html, host).toContain('المتجر غير متاح حاليًا')
      expect(html, host).not.toContain('Application error')
    }
  })

  test('the home page links its Arabic and English versions', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('link[rel="alternate"][hreflang="ar"]')).toHaveAttribute('href', 'http://localhost:3210/')
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute('href', 'http://localhost:3210/en')
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute('href', 'http://localhost:3210/')
  })

  test('a page this theme has no template for yet is not indexed', async ({ page }) => {
    await page.goto('/products/some-shirt')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('الصفحة دي مش موجودة')
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  })
})
