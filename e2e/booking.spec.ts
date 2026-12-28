import { expect, test } from '@playwright/test'
import { mockServices, startOf } from './booking-mock'
import { mockOrders } from './order-mock'
import { mockQuotes } from './quote-mock'

/* A services store books a day and an hour instead of a cart (spec 2026-12-22 services booking). */

const SHIRT = '01a20f95-7cdb-7cb8-8b9a-68a2364ee8f2'

test.describe('services booking', () => {
  test('from the service to a booked time, and the cart is left alone', async ({ page }) => {
    await mockQuotes(page)
    await mockServices(page)
    const sent = await mockOrders(page)
    const cartKey = `souqly:cart:${new URL(test.info().project.use.baseURL!).host}/salon-demo`
    const cart = JSON.stringify([{ product_id: 'kept-line', variant_id: null, quantity: 2 }])
    await page.addInitScript(
      ([key, value]) => {
        if (!sessionStorage.getItem('seeded')) {
          localStorage.setItem(key!, value!)
          sessionStorage.setItem('seeded', '1')
        }
      },
      [cartKey, cart],
    )

    await page.goto('/products/white-cotton-shirt?store=salon-demo')
    await expect(page.getByRole('banner').locator('a[href="/cart"]')).toHaveCount(0)
    await page.getByText('S', { exact: true }).click()
    await page.getByRole('button', { name: 'احجز ميعاد' }).first().click()
    await expect(page).toHaveURL(new RegExp(`/book\\?product=${SHIRT}&variant=.+&from=white-cotton-shirt$`))
    await expect(page.getByRole('heading', { level: 1, name: 'احجز ميعاد' })).toBeVisible()
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')

    const day = page.getByRole('group', { name: 'اختار اليوم' }).getByRole('button').nth(1)
    const date = (await day.getAttribute('data-date'))!
    await day.click()
    await page.locator(`button[data-starts="${startOf(date)}"]`).click()
    await page.getByLabel(/الاسم بالكامل/).fill('منى أحمد')
    await page.getByLabel(/رقم الموبايل/).fill('01001234567')
    await page.getByLabel(/المدينة/).fill('القاهرة')
    await page.getByLabel(/الشارع/).fill('شارع التحرير')
    await page.getByRole('button', { name: 'احجز الميعاد' }).click()

    await expect(page).toHaveURL(/\/orders\/track\/demo-token\?placed=1$/)
    await expect(page.getByText('طلب الحجز وصل، المتجر هيكلمك يأكد الميعاد')).toBeVisible()
    const body = sent[0]!.postDataJSON() as { items: { booking?: unknown }[] }
    expect(body.items).toHaveLength(1)
    expect(body.items[0]!.booking).toEqual({ starts_at: startOf(date) })
    expect(await page.evaluate((key) => localStorage.getItem(key), cartKey)).toBe(cart)
  })

  test('no time picked: told so, nothing sent', async ({ page }) => {
    await mockQuotes(page)
    await mockServices(page)
    const sent = await mockOrders(page)
    await page.goto(`/book?store=salon-demo`)
    await page.goto(`/book?product=${SHIRT}&variant=01a20f95-7ce1-7b7c-837f-21a10e7ab98b`)
    await page.getByLabel(/الاسم بالكامل/).fill('منى أحمد')
    await page.getByRole('button', { name: 'احجز الميعاد' }).click()
    await expect(page.getByText('اختار اليوم والساعة')).toBeVisible()
    expect(sent).toHaveLength(0)
  })

  test('any other store: no booking page', async ({ page }) => {
    await page.goto('/book?store=demo')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('الصفحة دي مش موجودة')
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  })
})
