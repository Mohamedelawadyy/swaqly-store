import { expect, test, type Page } from '@playwright/test'
import { catalogProducts } from '../src/core/test/fixtures/catalog-products'
import { mockProducts } from './products-mock'

const grid = (page: Page) => page.getByRole('list', { name: 'المنتجات' })
const cards = (page: Page) => grid(page).getByRole('listitem')
const names = (page: Page) => grid(page).getByRole('heading', { level: 3 }).allTextContents()
const filters = (page: Page) => page.getByRole('form', { name: 'فلترة المنتجات' })
const menBranch = catalogProducts.filter((p) => ['men', 'men-shirts'].includes(p.category?.slug ?? ''))

test.describe('category page', () => {
  test('from the header to a category: crumbs, title, chips, products', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('banner').getByRole('link', { name: 'رجالي' }).click()
    await expect(page).toHaveURL(/\/categories\/men$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('رجالي')
    await expect(page.getByText(`${menBranch.length} منتج`)).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'أقسام رجالي' }).getByRole('link', { name: 'قمصان · 10' })).toBeVisible()
    await expect(cards(page)).toHaveCount(menBranch.length)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'http://localhost:3210/categories/men')
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0)
  })

  test('two filters go in the address, and the address opens the same list', async ({ page, context }) => {
    await page.goto('/categories/men')
    await filters(page).getByRole('checkbox', { name: /قطن/ }).check()
    await expect(page).toHaveURL(/f\.material=cotton/)
    await filters(page).getByRole('checkbox', { name: /نعم/ }).check()
    await expect(page).toHaveURL(/f\.material=cotton&f\.organic=true/)
    await expect(page.getByRole('list', { name: 'الفلاتر المختارة' }).getByRole('link')).toHaveCount(2)
    await expect(page.getByRole('list', { name: 'الفلاتر المختارة' }).getByRole('link')).toHaveCount(2)
    const shown = await names(page)
    expect(shown.length).toBeGreaterThan(0)
    expect(shown.length).toBeLessThan(menBranch.length)
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow')

    const other = await context.newPage()
    await other.goto(page.url())
    await expect(cards(other)).toHaveCount(shown.length)
    expect(await names(other)).toEqual(shown)
  })

  test('sort by price, high to low', async ({ page }) => {
    await page.goto('/categories/men')
    await page.getByRole('combobox', { name: 'الترتيب' }).selectOption({ label: 'السعر: من الأعلى' })
    await expect(page).toHaveURL(/sort=price_desc/)
    const dearest = [...menBranch].sort((a, b) => b.price.amount - a.price.amount)[0]!
    await expect(grid(page).getByRole('heading', { level: 3 }).first()).toHaveText(dearest.name)
  })

  test('a hand-edited address still lists products', async ({ page }) => {
    const response = await page.goto('/categories/men?page=abc&sort=x&f.nope=1&rating=2')
    expect(response?.status()).toBe(200)
    await expect(page.getByText('بعض الفلاتر مش متاحة دلوقتي')).toBeVisible()
    await expect(cards(page)).toHaveCount(menBranch.length)
  })

  // The status is sent before the page streams (as for every unknown path): checked by its page and robots instead.
  test('an unknown category is the not-found page', async ({ page }) => {
    await page.goto('/categories/nope')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('الصفحة دي مش موجودة')
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  })

  test('in English', async ({ page }) => {
    await page.goto('/en/categories/men')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Men')
    await expect(page.getByText(`${menBranch.length} products`)).toBeVisible()
  })
})

test.describe('search page', () => {
  test('show more adds the next page and remembers it', async ({ page }) => {
    const asked = await mockProducts(page)
    await page.goto('/search')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('كل المنتجات')
    await expect(cards(page)).toHaveCount(24)
    await page.getByRole('link', { name: 'عرض المزيد' }).click()
    await expect(cards(page)).toHaveCount(30)
    await expect(page.getByText('شاهدت 30 من 30')).toBeVisible()
    await expect(page.getByRole('link', { name: 'عرض المزيد' })).toHaveCount(0)
    await expect(page).toHaveURL(/\/search\?page=2$/)
    expect(new URL(asked[0]!.url()).searchParams.get('page')).toBe('2')
  })

  test('show more that fails offers to try again', async ({ page }) => {
    await mockProducts(page, { fail: true })
    await page.goto('/search')
    await page.getByRole('link', { name: 'عرض المزيد' }).click()
    await expect(page.getByText('ما قدرناش نجيب منتجات أكتر')).toBeVisible()
    await expect(cards(page)).toHaveCount(24)
  })

  test('nothing found: the words, clear filters and the categories', async ({ page }) => {
    await page.goto('/search?q=zzz')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('نتايج البحث عن «zzz»')
    await expect(page.getByText('مفيش نتايج لـ «zzz»')).toBeVisible()
    await expect(page.getByRole('main').getByRole('link', { name: 'رجالي' })).toBeVisible()
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow')
  })

  test('the header search box lands here with the words', async ({ page }) => {
    await page.goto('/')
    const box = page.getByRole('banner').getByRole('searchbox')
    await box.fill('shirt')
    await box.press('Enter')
    await expect(page).toHaveURL(/\/search\?q=shirt/)
    await expect(page.getByRole('search', { name: 'ابحث في المتجر' }).getByRole('searchbox')).toHaveValue('shirt')
    expect((await names(page)).length).toBeGreaterThan(0)
  })
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('filters open in a sheet and close with Escape; nothing scrolls sideways', async ({ page }) => {
    await page.goto('/categories/men')
    const open = page.getByRole('button', { name: 'فلترة' })
    await open.click()
    const sheet = page.getByRole('dialog', { name: 'الفلاتر' })
    await expect(sheet.getByRole('form', { name: 'فلترة المنتجات' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
    await expect(open).toBeFocused()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  })

  test('a filter chosen in the sheet applies with its button', async ({ page }) => {
    await page.goto('/categories/men')
    await page.getByRole('button', { name: 'فلترة' }).click()
    const sheet = page.getByRole('dialog', { name: 'الفلاتر' })
    await sheet.getByRole('checkbox', { name: /قطن/ }).check()
    await expect(page).toHaveURL(/\/categories\/men$/)
    await sheet.getByRole('button', { name: 'تطبيق' }).click()
    await expect(page).toHaveURL(/f\.material=cotton/)
    await expect(page.getByRole('button', { name: 'فلترة · 1' })).toBeVisible()
  })

  test('the search icon opens the search page; the header stays on one row', async ({ page }) => {
    await page.goto('/')
    const header = await page.getByRole('banner').boundingBox()
    expect(header!.height).toBeLessThan(90)
    await page.getByRole('banner').getByRole('link', { name: 'بحث' }).click()
    await expect(page).toHaveURL(/\/search$/)
    await expect(page.getByRole('search', { name: 'ابحث في المتجر' }).getByRole('searchbox')).toBeVisible()
  })
})
