import { expect, test } from '@playwright/test'
import { mockQuotes } from './quote-mock'

test.describe('restaurant menu', () => {
  test('a restaurant: the menu from the header, one press adds, the cart says delivery', async ({ page }) => {
    await mockQuotes(page)
    await page.goto('/?store=resto-demo')
    const link = page.getByRole('banner').getByRole('link', { name: 'المنيو' }).first()
    await link.click()
    await expect(page).toHaveURL(/\/menu$/)
    await expect(page.getByRole('heading', { level: 1, name: 'المنيو' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'أقسام المنيو' })).toBeVisible()
    await page.getByRole('button', { name: /^أضف .* للسلة$/ }).first().click()
    await expect(page.getByRole('link', { name: 'السلة (1)' })).toBeVisible()
  })

  test('the section chips stay in sight below the sticky header while scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 500 })
    await page.goto('/menu?store=resto-demo')
    await page.mouse.wheel(0, 1500)
    await page.waitForTimeout(300)
    const header = await page.getByRole('banner').boundingBox()
    const chips = await page.getByRole('navigation', { name: 'أقسام المنيو' }).boundingBox()
    expect(chips!.y).toBeGreaterThanOrEqual(header!.y + header!.height - 1)
    expect(chips!.y).toBeLessThan(header!.y + header!.height + 40)
  })

  test("a restaurant's cart says delivery, not shipping", async ({ page }) => {
    await mockQuotes(page)
    // A line the test pricing knows (the demo shirt, size S), in this store's own cart.
    await page.addInitScript((key) => {
      localStorage.setItem(key, JSON.stringify([{ product_id: '01a20f95-7cdb-7cb8-8b9a-68a2364ee8f2', variant_id: '01a20f95-7ce1-7b7c-837f-21a10e7ab98b', quantity: 1 }]))
    }, `souqly:cart:${new URL(test.info().project.use.baseURL!).host}/resto-demo`)
    await page.goto('/cart?store=resto-demo')
    const summary = page.getByRole('region', { name: 'ملخص الطلب' })
    await expect(summary.getByText('التوصيل', { exact: true })).toBeVisible()
    await expect(summary.getByText('الشحن', { exact: true })).toHaveCount(0)
  })

  test('any other store: no menu page and no menu link', async ({ page }) => {
    await page.goto('/?store=demo')
    await expect(page.getByRole('banner').getByRole('link', { name: 'المنيو' })).toHaveCount(0)
    await page.goto('/menu')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('الصفحة دي مش موجودة')
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  })
})
