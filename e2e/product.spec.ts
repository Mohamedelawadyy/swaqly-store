import { expect, test, type Page } from '@playwright/test'
import { mockRewards } from './rewards-mock'

const SHIRT = '/products/white-cotton-shirt'
const cartBadge = (page: Page) => page.locator('header [data-nsm-cart-count]')
/** The first add button: the one in the page (the phone's sticky bar has a second one). */
const addButton = (page: Page) => page.getByRole('button', { name: 'أضف للسلة' }).first()

test.describe('product page', () => {
  test('the page is drawn once, on a first visit and after', async ({ page }) => {
    // Counted once the page has settled: a doubled page shows up after hydration, not in the first HTML.
    await page.goto(SHIRT, { waitUntil: 'networkidle' })
    expect(await page.locator('main').count()).toBe(1)
    await page.reload({ waitUntil: 'networkidle' })
    expect(await page.locator('main').count()).toBe(1)
  })

  test('a product card on the home page opens the product page', async ({ page }) => {
    const errors: string[] = []
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    // The product page's reviews list asks the API from the browser: answer it, or it may fail before the test ends.
    await mockRewards(page)
    await page.goto('/')
    const card = page.getByRole('article').first()
    const name = (await card.getByRole('heading').textContent())!.trim()
    await card.getByRole('link').first().click()
    await expect(page).toHaveURL(/\/products\//)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
    await expect(page).toHaveTitle(new RegExp(name))
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0)
    expect(errors).toEqual([])
  })

  test('choose a size and add to cart: the header shows 1, and still 1 after reload', async ({ page }) => {
    await page.goto(SHIRT)
    await page.getByText('S', { exact: true }).click()
    await addButton(page).click()
    await expect(page.getByText('اتضاف للسلة ✓').first()).toBeVisible()
    await expect(cartBadge(page)).toHaveText('1')
    await expect(page.getByRole('link', { name: 'السلة (1)' })).toBeVisible()
    await page.reload()
    await expect(cartBadge(page)).toHaveText('1')
  })

  test('adding without a size asks for one', async ({ page }) => {
    await page.goto(SHIRT)
    await addButton(page).click()
    await expect(page.getByText('اختار المقاس').first()).toBeVisible()
    await expect(cartBadge(page)).toBeHidden()
  })

  test('the sold-out size cannot be chosen', async ({ page }) => {
    await page.goto(SHIRT)
    await expect(page.getByRole('radio', { name: /^L — نفدت الكمية/ })).toBeDisabled()
  })

  test('keyboard: Tab reaches the sizes, arrows choose, Enter on the button adds', async ({ page }) => {
    await page.goto(SHIRT)
    await page.getByRole('radio', { name: 'S' }).focus()
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowLeft') // right to left: the next size is to the left
    await expect(page.getByRole('radio', { name: 'M' })).toBeChecked()
    await addButton(page).focus()
    await page.keyboard.press('Enter')
    await expect(cartBadge(page)).toHaveText('1')
  })

  test('Enter in the quantity box adds, without reloading the page', async ({ page }) => {
    await page.goto(SHIRT)
    await page.getByText('M', { exact: true }).click()
    const quantity = page.getByRole('spinbutton', { name: 'الكمية' })
    await quantity.fill('3')
    await quantity.press('Enter')
    await expect(cartBadge(page)).toHaveText('3')
    await expect(page).toHaveURL(new RegExp(`${SHIRT}$`))
  })

  test('the JSON-LD says InStock at 450.00 EGP', async ({ page }) => {
    await page.goto(SHIRT)
    const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!)
    expect(ld).toMatchObject({ '@type': 'Product', name: 'قميص قطن أبيض' })
    expect(ld.offers).toMatchObject({ price: '450.00', priceCurrency: 'EGP', availability: 'https://schema.org/InStock' })
  })

  test('a sold-out product has a disabled button saying so', async ({ page }) => {
    await page.goto('/products/sold-out')
    await expect(page.getByRole('button', { name: 'نفدت الكمية' })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'أضف للسلة' })).toHaveCount(0)
  })

  test('a product with no sizes adds without choosing anything', async ({ page }) => {
    await page.goto('/products/basic-t-shirt')
    await expect(page.getByRole('radio')).toHaveCount(0)
    await addButton(page).click()
    await expect(cartBadge(page)).toHaveText('1')
  })

  test('an unknown product is the 404 page and not indexed', async ({ page }) => {
    const res = await page.goto('/products/unknown')
    expect(res?.status()).toBe(200) // streamed: the status is sent before the page knows (spec §14)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('الصفحة دي مش موجودة')
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  })

  test('no layout shift from the cart badge', async ({ page }) => {
    await page.goto('/')
    await page.evaluate(() => localStorage.setItem(`souqly:cart:${location.host}/demo`, JSON.stringify([{ product_id: 'p', quantity: 2 }])))
    await page.goto(SHIRT)
    await expect(cartBadge(page)).toHaveText('2')
    const shift = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          let total = 0
          new PerformanceObserver((list) => {
            for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!e.hadRecentInput) total += e.value
          }).observe({ type: 'layout-shift', buffered: true })
          setTimeout(() => resolve(total), 500)
        }),
    )
    expect(shift).toBeLessThan(0.01)
  })
})

test.describe('product page on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('the sticky add-to-cart bar is visible and adds', async ({ page }) => {
    await page.goto(SHIRT)
    const bar = page.locator('[data-nsm-sticky-buy]')
    await expect(bar).toBeVisible()
    await page.getByText('M', { exact: true }).click()
    await bar.getByRole('button', { name: 'أضف للسلة' }).click()
    await expect(cartBadge(page)).toHaveText('1')
  })

  test('the sticky bar never covers the end of the page', async ({ page }) => {
    await page.goto(SHIRT)
    // Right after load the streamed page can still sit hidden (React shows Suspense content in batches), with zero size.
    await expect(page.locator('[data-nsm-sticky-buy]')).toBeVisible()
    await expect(page.locator('footer')).toBeVisible()
    // Until the page has really reached its end: right after load, a scroll can be undone by late layout.
    await expect
      .poll(() =>
        page.evaluate(() => {
          window.scrollTo(0, document.documentElement.scrollHeight)
          return Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight
        }),
      )
      .toBe(true)
    const bar = await page.locator('[data-nsm-sticky-buy]').boundingBox()
    const footer = await page.locator('footer').boundingBox()
    expect(bar && footer).toBeTruthy()
    expect(footer!.y + footer!.height).toBeLessThanOrEqual(bar!.y + 1)
  })

  test('an error from the sticky button can be seen', async ({ page }) => {
    await page.goto(SHIRT)
    await page.locator('[data-nsm-sticky-buy]').getByRole('button', { name: 'أضف للسلة' }).click()
    const message = page.locator('[data-nsm-sticky-buy]').getByText('اختار المقاس')
    await expect(message).toBeVisible()
    // visible to the eye, not only to screen readers (sr-only is 1px)
    expect((await message.boundingBox())!.width).toBeGreaterThan(20)
  })
})
