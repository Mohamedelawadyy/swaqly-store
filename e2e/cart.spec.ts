import { expect, test, type Page } from '@playwright/test'
import { mockQuotes } from './quote-mock'

const SHIRT = '01a20f95-7cdb-7cb8-8b9a-68a2364ee8f2'
const S = '01a20f95-7ce1-7b7c-837f-21a10e7ab98b'
const L = '01a20f95-7ce6-71eb-a4e9-c9fa2deb7ed0'
const NAME = 'قميص قطن أبيض'

/** Puts lines in this store's cart before the page loads (localhost: the store's key is the host). */
async function seed(page: Page, lines: Array<{ variant_id: string; quantity: number }>) {
  await page.addInitScript(
    ([key, value]) => {
      if (!sessionStorage.getItem('seeded')) {
        localStorage.setItem(key!, value!)
        sessionStorage.setItem('seeded', '1')
      }
    },
    [`souqly:cart:${new URL(test.info().project.use.baseURL!).host}/demo`, JSON.stringify(lines.map((l) => ({ product_id: SHIRT, ...l })))],
  )
}

const summary = (page: Page) => page.getByRole('region', { name: 'ملخص الطلب' })
const total = (page: Page) => summary(page).getByTestId('plt-total')

test.describe('cart page', () => {
  test('an empty cart says so and links home', async ({ page }) => {
    await mockQuotes(page)
    await page.goto('/cart')
    await expect(page.getByText('سلتك فاضية لسه.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'كمّل تسوق' })).toHaveAttribute('href', '/')
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  })

  test('add from the product page, open the cart from the header, see the line and total', async ({ page }) => {
    await mockQuotes(page)
    await page.goto('/products/white-cotton-shirt')
    await page.getByText('S', { exact: true }).click()
    await page.getByRole('button', { name: 'زيادة' }).first().click()
    await page.getByRole('button', { name: 'أضف للسلة' }).first().click()
    await page.getByRole('link', { name: 'السلة (2)' }).click()
    await expect(page).toHaveURL(/\/cart$/)
    await expect(page.getByRole('heading', { name: NAME })).toBeVisible()
    await expect(total(page)).toContainText('٩٥٠')
  })

  test('+ and − change the total', async ({ page }) => {
    await mockQuotes(page)
    await seed(page, [{ variant_id: S, quantity: 1 }])
    await page.goto('/cart')
    await expect(total(page)).toContainText('٥٠٠')
    await page.getByRole('button', { name: `زوّد كمية ${NAME}` }).click()
    await expect(total(page)).toContainText('٩٥٠')
    await page.getByRole('button', { name: `قلّل كمية ${NAME}` }).click()
    await expect(total(page)).toContainText('٥٠٠')
  })

  test('removing the last line leaves an empty cart', async ({ page }) => {
    await mockQuotes(page)
    await seed(page, [{ variant_id: S, quantity: 1 }])
    await page.goto('/cart')
    await page.getByRole('button', { name: `شيل ${NAME} من السلة` }).click()
    await expect(page.getByText('سلتك فاضية لسه.')).toBeVisible()
  })

  test('a good coupon gives a discount; a bad one says why and stays typed', async ({ page }) => {
    await mockQuotes(page)
    await seed(page, [{ variant_id: S, quantity: 2 }])
    await page.goto('/cart')
    const code = page.getByLabel('كود الخصم')
    await code.fill('SAVE10')
    await page.getByRole('button', { name: 'طبّق' }).click()
    await expect(summary(page).getByTestId('plt-discount')).toContainText('٩٠')
    await page.getByRole('button', { name: 'شيل الكود' }).click()
    await expect(summary(page).getByTestId('plt-discount')).toHaveCount(0)
    await code.fill('NOPE')
    await page.getByRole('button', { name: 'طبّق' }).click()
    await expect(page.getByText('رمز الكوبون غير موجود.')).toBeVisible()
    await expect(code).toHaveValue('NOPE')
  })

  test('a sold-out line blocks checkout until removed', async ({ page }) => {
    await mockQuotes(page)
    await seed(page, [
      { variant_id: S, quantity: 1 },
      { variant_id: L, quantity: 1 },
    ])
    await page.goto('/cart')
    await expect(page.getByText('مش متاح دلوقتي')).toBeVisible()
    await expect(page.getByRole('button', { name: 'إتمام الطلب' })).toBeDisabled()
    await page.getByRole('button', { name: 'شيلهم' }).click()
    await expect(page.getByRole('link', { name: 'إتمام الطلب' })).toHaveAttribute('href', '/checkout')
  })

  test('more than the stock is lowered to what is left, and saved', async ({ page }) => {
    await mockQuotes(page)
    await seed(page, [{ variant_id: S, quantity: 50 }])
    await page.goto('/cart')
    await expect(page.getByText('متاح 11 بس')).toBeVisible()
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem(`souqly:cart:${location.host}/demo`)!))
    expect(saved[0].quantity).toBe(11)
  })

  test('a first visit straight to the cart still sends a device id', async ({ browser }) => {
    const context = await browser.newContext()
    const page = await context.newPage()
    const requests = await mockQuotes(page)
    await seed(page, [{ variant_id: S, quantity: 1 }])
    await page.goto('/cart')
    await expect(total(page)).toContainText('٥٠٠')
    expect(requests[0]!.headers()['x-device-id']).toMatch(/\S{8,}/)
    await context.close()
  })

  test('phone: the summary sits under the lines and nothing overflows', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await mockQuotes(page)
    await seed(page, [{ variant_id: S, quantity: 1 }])
    await page.goto('/cart')
    await expect(total(page)).toContainText('٥٠٠')
    const line = await page.getByRole('listitem').first().boundingBox()
    const box = await summary(page).boundingBox()
    expect(box!.y).toBeGreaterThan(line!.y + line!.height - 1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  })

  test('/en/cart is in English', async ({ page }) => {
    await mockQuotes(page)
    await page.goto('/en/cart')
    await expect(page.getByText('Your cart is empty.')).toBeVisible()
    await expect(page).toHaveTitle(/Cart \|/)
  })
})
