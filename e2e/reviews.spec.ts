import { expect, test, type Page } from '@playwright/test'
import { mockOrders } from './order-mock'
import { mockRewards } from './rewards-mock'

const SHIRT = '01a20f95-7cdb-7cb8-8b9a-68a2364ee8f2'
const PRODUCT = '/products/white-cotton-shirt'
const host = () => new URL(test.info().project.use.baseURL!).host
const reviews = (page: Page) => page.getByRole('region', { name: 'تقييمات العملاء' })

/** Orders placed from this browser, newest first, before the first page. */
async function seedOrders(page: Page, tokens: string[]) {
  await page.addInitScript(
    ([key, list]) => {
      if (sessionStorage.getItem('seeded')) return
      localStorage.setItem(key!, list!)
      sessionStorage.setItem('seeded', '1')
    },
    [
      `souqly:orders:${host()}/demo`,
      JSON.stringify(tokens.map((t, i) => ({ number: 10482 + i, tracking_token: t, placed_at: '2026-12-10' }))),
    ],
  )
}

test.describe('reviews on the product page', () => {
  test('the summary is in the server HTML, the list is not', async ({ request }) => {
    const html = await (await request.get(PRODUCT)).text()
    const block = html.slice(html.indexOf('id="reviews"'))
    expect(block).toContain('تقييمات العملاء')
    expect(block).toContain('>4.3<')
    expect(block).toMatch(/href="\/account"[^>]*>اكتب تقييمًا</)
    expect(block.match(/data-rating="\d"/g)).toHaveLength(5)
    expect(block).not.toContain('مفيد (')
  })

  test('the list after scrolling: photos filter, show more, helpful twice, report', async ({ page }) => {
    await mockRewards(page)
    await page.goto(PRODUCT)
    const block = reviews(page)
    await block.scrollIntoViewIfNeeded()
    const articles = block.getByRole('article')
    await expect(articles).toHaveCount(10)
    await block.getByRole('button', { name: 'عرض المزيد من التقييمات' }).click()
    await expect(articles).toHaveCount(20)
    await block.getByRole('button', { name: 'بصور' }).click()
    await expect(articles).toHaveCount(7)
    await block.getByRole('button', { name: 'الكل', exact: true }).click()
    await expect(articles).toHaveCount(10)

    const first = articles.first()
    const helpful = first.getByRole('button', { name: /^مفيد/ })
    const before = Number((await helpful.textContent())!.match(/\d+/)![0])
    await helpful.click()
    await expect(helpful).toHaveText(`مفيد (${before + 1})`)
    await expect(helpful).toHaveAttribute('aria-pressed', 'true')
    await helpful.click()
    await expect(helpful).toHaveText(`مفيد (${before})`)

    await first.getByRole('button', { name: 'إبلاغ' }).click()
    const dialog = page.getByRole('dialog', { name: 'الإبلاغ عن التقييم' })
    await dialog.getByRole('radio', { name: 'تقييم غير حقيقي' }).check()
    await dialog.getByRole('button', { name: 'إرسال البلاغ' }).click()
    await expect(first.getByText('شكرًا، سيراجعه المتجر')).toBeVisible()
    await expect(first.getByRole('button', { name: 'إبلاغ' })).toBeDisabled()
  })

  test('a guest with this order on the device: write a review opens the order with the form, and sends it', async ({
    page,
  }) => {
    await seedOrders(page, ['demo-token'])
    await mockRewards(page)
    await mockOrders(page, { order: { status: 'delivered' } })
    await page.goto(PRODUCT)
    await reviews(page).getByRole('link', { name: 'اكتب تقييمًا' }).click()
    await expect(page).toHaveURL(new RegExp(`/orders/track/demo-token\\?review=1&product=${SHIRT}$`))
    const rate = page.getByRole('region', { name: 'قيّم مشترياتك' })
    await rate.getByRole('radio', { name: 'كويس' }).check({ force: true })
    await rate.getByRole('button', { name: 'ابعت التقييم' }).click()
    await expect(rate.getByText('شكرًا! تقييمك هيظهر بعد ما المتجر يراجعه')).toBeVisible()
    await rate.getByRole('button', { name: 'رجوع لمشترياتك' }).click()
    await expect(rate.getByText('مستني مراجعة المتجر')).toBeVisible()
  })

  test('an order whose owner has an account asks to sign in', async ({ page }) => {
    await seedOrders(page, ['acct-token'])
    await mockRewards(page)
    await page.goto(PRODUCT)
    await reviews(page).getByRole('link', { name: 'اكتب تقييمًا' }).click()
    await expect(reviews(page).getByText('ادخل حسابك عشان تقيّم')).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`${PRODUCT}$`))
  })
})

test.describe('the reminder link', () => {
  test('on a delivered order it opens the form', async ({ page }) => {
    await mockRewards(page)
    await mockOrders(page, { order: { status: 'delivered' } })
    await page.goto('/orders/track/demo-token?review=1')
    const rate = page.getByRole('region', { name: 'قيّم مشترياتك' })
    await expect(rate.getByRole('radio', { name: 'ممتاز' })).toBeAttached()
    await expect(rate.getByText('قميص قطن أبيض')).toBeVisible()
    // One frame: the form sits in the section's card without a card of its own.
    const form = rate.locator('form')
    await expect(form).toHaveCSS('border-top-width', '0px')
    await expect(form).toHaveCSS('box-shadow', 'none')
  })
})
