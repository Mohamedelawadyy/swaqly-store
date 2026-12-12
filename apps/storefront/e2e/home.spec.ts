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
    await expect(page.getByRole('navigation', { name: 'الأقسام' }).first()).toBeHidden()
  })
})
