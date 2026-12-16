import { expect, test } from '@playwright/test'
import { LOOKUP_PHONE, mockOrders } from './order-mock'
import { mockUnsubscribe, SUBSCRIBED, UNSUBSCRIBED } from './unsubscribe-mock'

test.describe('free page', () => {
  test('title, text and crumbs; indexed under its own address', async ({ page }) => {
    await page.goto('/pages/about-us')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('من إحنا')
    await expect(page.getByRole('heading', { level: 2, name: 'قصتنا' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'مسار الصفحة' }).getByRole('link', { name: 'الرئيسية' })).toBeVisible()
    await expect(page).toHaveTitle(/حكاية متجر النيل/)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/pages\/about-us$/)
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0)
  })

  test('in English', async ({ page }) => {
    await page.goto('/en/pages/about-us')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('About us')
    await expect(page.getByRole('link', { name: 'Shipping policy' })).toHaveAttribute('href', '/en/pages/shipping')
  })

  test('a page that does not exist', async ({ page }) => {
    await page.goto('/pages/nope')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('الصفحة دي مش موجودة')
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  })
})

test.describe('find an order', () => {
  test('from the footer, by number and phone, to the order page', async ({ page }) => {
    await mockOrders(page)
    await page.goto('/')
    await page.getByRole('contentinfo').getByRole('link', { name: 'تتبّع طلبك' }).click()
    await expect(page).toHaveURL(/\/orders$/)
    await page.getByLabel('رقم الطلب').fill('#10482')
    await page.getByLabel('رقم الموبايل').fill(LOOKUP_PHONE)
    await page.getByRole('button', { name: 'دوّر على الطلب' }).click()
    await expect(page).toHaveURL(/\/orders\/track\/demo-token$/)
    await expect(page.getByTestId('plt-order-status')).toBeVisible()
  })

  test('not found keeps the form and says so', async ({ page }) => {
    await mockOrders(page)
    await page.goto('/orders')
    await page.getByLabel('رقم الطلب').fill('10482')
    await page.getByLabel('رقم الموبايل').fill('01009999999')
    await page.getByRole('button', { name: 'دوّر على الطلب' }).click()
    await expect(page.locator('.plt-alert')).toHaveText(/مالقيناش طلب/)
    await expect(page).toHaveURL(/\/orders$/)
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  })
})

test.describe('unsubscribe', () => {
  test('opening the link stops nothing; the button does', async ({ page }) => {
    const posts = await mockUnsubscribe(page)
    await page.goto(`/unsubscribe/${SUBSCRIBED}`)
    const stop = page.getByRole('button', { name: 'أوقف الرسائل التسويقية' })
    await expect(stop).toBeVisible()
    expect(posts).toEqual([])
    await stop.click()
    await expect(page.getByText(/تم، مش هتوصلك رسايل تسويقية/)).toBeVisible()
    expect(posts).toEqual([SUBSCRIBED])
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  })

  test('already off, and a wrong link', async ({ page }) => {
    await mockUnsubscribe(page)
    await page.goto(`/unsubscribe/${UNSUBSCRIBED}`)
    await expect(page.getByText('إنت مش مشترك في الرسايل التسويقية أصلًا.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'أوقف الرسائل التسويقية' })).toHaveCount(0)
    await page.goto('/unsubscribe/wrong')
    await expect(page.getByText('الرابط ده مش صالح')).toBeVisible()
  })
})
