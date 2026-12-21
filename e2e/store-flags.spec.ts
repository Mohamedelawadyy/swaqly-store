import { expect, test } from '@playwright/test'
import { mockQuotes } from './quote-mock'

const SHIRT = '01a20f95-7cdb-7cb8-8b9a-68a2364ee8f2'
const S = '01a20f95-7ce1-7b7c-837f-21a10e7ab98b'

// The demo store's plan removes the platform's mark (branding.powered_by false) and runs coupons (capabilities.coupons on).
test.describe("what the store's plan and capabilities allow", () => {
  test('no platform mark in the footer when the plan removes it', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('contentinfo')).toBeVisible()
    await expect(page.locator('[data-powered-by]')).toHaveCount(0)
  })

  test('coupons on: the checkout keeps its coupon box', async ({ page }) => {
    await mockQuotes(page)
    const host = new URL(test.info().project.use.baseURL!).host
    await page.addInitScript(
      ([key, value]) => localStorage.setItem(key!, value!),
      [`souqly:cart:${host}/demo`, JSON.stringify([{ product_id: SHIRT, variant_id: S, quantity: 1 }])],
    )
    await page.goto('/checkout')
    await expect(page.getByLabel('كود الخصم')).toBeVisible()
  })
})
