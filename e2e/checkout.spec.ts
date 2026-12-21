import { expect, test, type Page } from '@playwright/test'
import { mockOrders, OTP_CODE, VERIFY_PHONE } from './order-mock'
import { mockQuotes } from './quote-mock'

const SHIRT = '01a20f95-7cdb-7cb8-8b9a-68a2364ee8f2'
const S = '01a20f95-7ce1-7b7c-837f-21a10e7ab98b'

/** Puts one shirt in this store's cart before the page loads (once per test, so a later page sees the real cart). */
async function seed(page: Page) {
  await page.addInitScript(
    ([key, value]) => {
      if (!sessionStorage.getItem('seeded')) {
        localStorage.setItem(key!, value!)
        sessionStorage.setItem('seeded', '1')
      }
    },
    [`souqly:cart:${new URL(test.info().project.use.baseURL!).host}/demo`, JSON.stringify([{ product_id: SHIRT, variant_id: S, quantity: 1 }])],
  )
}

async function fill(page: Page, { phone = '01001234567', street = 'شارع التحرير' } = {}) {
  await page.getByLabel(/الاسم بالكامل/).fill('منى أحمد')
  await page.getByLabel(/رقم الموبايل/).fill(phone)
  await page.getByLabel(/المدينة/).fill('القاهرة')
  if (street) await page.getByLabel(/الشارع/).fill(street)
}

const placeOrder = (page: Page) => page.getByRole('button', { name: 'تأكيد الطلب' })
const summary = (page: Page) => page.getByRole('region', { name: 'ملخص الطلب' })
const due = (page: Page) => summary(page).getByTestId('plt-due')
/** The checkout's message (Next's route announcer is an alert too). */
const alert = (page: Page) => summary(page).getByRole('alert')

test.describe('checkout', () => {
  test('from the product page to the thanks, and the cart is empty after', async ({ page }) => {
    await mockQuotes(page)
    await mockOrders(page)
    await page.goto('/products/white-cotton-shirt')
    await page.getByText('S', { exact: true }).click()
    await page.getByRole('button', { name: 'أضف للسلة' }).first().click()
    await page.getByRole('link', { name: 'السلة (1)' }).click()
    await page.getByRole('link', { name: 'إتمام الطلب' }).click()
    await expect(page).toHaveURL(/\/checkout$/)
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
    await expect(due(page)).toContainText('٥٠٠')
    await fill(page)
    await placeOrder(page).click()
    await expect(page).toHaveURL(/\/orders\/track\/demo-token\?placed=1$/)
    await expect(page.getByRole('heading', { level: 1, name: 'شكرًا منى أحمد، وصلنا طلبك!' })).toBeVisible()
    await expect(page.getByText('#10482')).toBeVisible()
    await expect(page.getByRole('link', { name: 'السلة', exact: true })).toBeVisible()
  })

  test('a missing street is pointed out under it', async ({ page }) => {
    await mockQuotes(page)
    const sent = await mockOrders(page)
    await seed(page)
    await page.goto('/checkout')
    await expect(due(page)).toBeVisible()
    await fill(page, { street: '' })
    await placeOrder(page).click()
    const street = page.getByLabel(/الشارع/)
    await expect(street).toHaveAttribute('aria-invalid', 'true')
    await expect(street).toBeFocused()
    await expect(page.getByText('الخانة دي مطلوبة')).toBeVisible()
    expect(sent).toHaveLength(0)
  })

  test('the phone code: wrong, then right, then the order', async ({ page }) => {
    await mockQuotes(page)
    const sent = await mockOrders(page)
    await seed(page)
    await page.goto('/checkout')
    await expect(due(page)).toBeVisible()
    await fill(page, { phone: VERIFY_PHONE })
    await placeOrder(page).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByLabel('الكود').fill('000000')
    await dialog.getByRole('button', { name: 'تأكيد وإرسال الطلب' }).click()
    await expect(dialog.getByText('الكود غلط، فاضل 2 محاولات')).toBeVisible()
    await dialog.getByLabel('الكود').fill(OTP_CODE)
    await dialog.getByRole('button', { name: 'تأكيد وإرسال الطلب' }).click()
    await expect(page).toHaveURL(/\/orders\/track\/demo-token\?placed=1$/)
    expect(sent).toHaveLength(2)
    expect(sent[1]!.headers()['idempotency-key']).toBe(sent[0]!.headers()['idempotency-key'])
    expect(sent[1]!.postDataJSON().phone_verification_token).toBe('proof-+201000000009')
  })

  test('«change number» closes the code screen onto the phone field', async ({ page }) => {
    await mockQuotes(page)
    await mockOrders(page)
    await seed(page)
    await page.goto('/checkout')
    await expect(due(page)).toBeVisible()
    await fill(page, { phone: VERIFY_PHONE })
    await placeOrder(page).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: 'تغيير الرقم' }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByLabel(/رقم الموبايل/)).toBeFocused()
    await page.waitForTimeout(100)
    await expect(page.getByLabel(/رقم الموبايل/)).toBeFocused()
  })

  test('a dropped connection, then the same key again', async ({ page }) => {
    await mockQuotes(page)
    const sent = await mockOrders(page, { orders: ['abort'] })
    await seed(page)
    await page.goto('/checkout')
    await expect(due(page)).toBeVisible()
    await fill(page)
    await placeOrder(page).click()
    await expect(alert(page)).toContainText('النت قطع')
    await placeOrder(page).click()
    await expect(page).toHaveURL(/\/orders\/track\/demo-token\?placed=1$/)
    expect(sent).toHaveLength(2)
    expect(sent[0]!.headers()['idempotency-key']).toBeTruthy()
    expect(sent[1]!.headers()['idempotency-key']).toBe(sent[0]!.headers()['idempotency-key'])
  })

  test('402: not taking orders now, and the cart stays', async ({ page }) => {
    await mockQuotes(page)
    await mockOrders(page, {
      orders: [{ status: 402, body: { success: false, message: 'Plan limit', data: null, errors: null, code: 'order_limit_reached' } }],
    })
    await seed(page)
    await page.goto('/checkout')
    await expect(due(page)).toBeVisible()
    await fill(page)
    await placeOrder(page).click()
    await expect(alert(page)).toHaveText('المتجر مش بياخد طلبات دلوقتي، جرّب تاني بعدين')
    const cart = await page.evaluate(() => JSON.parse(localStorage.getItem(`souqly:cart:${location.host}/demo`) ?? '[]'))
    expect(cart).toHaveLength(1)
  })

  test('a store on holiday shows why instead of the form', async ({ request }) => {
    const html = await (await request.get('/checkout', { headers: { host: 'holiday-shop.test' } })).text()
    expect(html).toContain('المتجر في إجازة لحد')
    expect(html).toContain('راجعين بعد رأس السنة')
    expect(html).not.toContain('id="plt-checkout-form"')
  })

  test('phone: nothing overflows and the confirm button can be reached', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await mockQuotes(page)
    await mockOrders(page)
    await seed(page)
    await page.goto('/checkout')
    await expect(due(page)).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await placeOrder(page).scrollIntoViewIfNeeded()
    await expect(placeOrder(page)).toBeInViewport()
    expect((await page.getByLabel(/الاسم بالكامل/).boundingBox())!.height).toBeGreaterThanOrEqual(48)
  })

  test('/en/checkout is in English', async ({ page }) => {
    await mockQuotes(page)
    await mockOrders(page)
    await seed(page)
    await page.goto('/en/checkout')
    await expect(page.getByRole('heading', { name: /Contact details/ })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Place order' })).toBeVisible()
    await expect(page).toHaveTitle(/Checkout \|/)
  })
})

test.describe('order page', () => {
  test('/track/{token} opens the order page', async ({ page }) => {
    await mockOrders(page)
    await page.goto('/track/demo-token')
    await expect(page).toHaveURL(/\/orders\/track\/demo-token$/)
    await expect(page.getByRole('heading', { level: 1, name: 'طلب رقم #10482' })).toBeVisible()
  })

  test('a cancelled order: the steps stop, and the badge says so', async ({ page }) => {
    await mockOrders(page, {
      order: {
        status: 'cancelled',
        timeline: [
          { event: 'status_changed', status: 'pending', at: '2026-12-15T10:30:00Z' },
          { event: 'status_changed', status: 'confirmed', at: '2026-12-15T11:00:00Z' },
          { event: 'status_changed', status: 'cancelled', at: '2026-12-15T12:00:00Z' },
        ],
      },
    })
    await page.goto('/orders/track/demo-token')
    await expect(page.getByTestId('plt-order-status')).toContainText('ملغي')
    const steps = page.getByRole('list', { name: 'مراحل الطلب' }).getByRole('listitem')
    await expect(steps.nth(1)).toHaveAttribute('aria-current', 'step')
  })

  test('an unknown token', async ({ page }) => {
    await mockOrders(page)
    await page.goto('/orders/track/nope')
    await expect(page.getByText('مش لاقيين الطلب ده. اتأكد من الرابط')).toBeVisible()
  })
})
