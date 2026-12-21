import { expect, test, type Page } from '@playwright/test'
import { ACCOUNT_PASSWORD, ACCOUNT_PHONE, mockAccount, SESSION_TOKEN, storedSession } from './account-mock'
import { mockOrders } from './order-mock'
import { mockQuotes } from './quote-mock'

const SHIRT = '01a20f95-7cdb-7cb8-8b9a-68a2364ee8f2'
const S = '01a20f95-7ce1-7b7c-837f-21a10e7ab98b'
const host = () => new URL(test.info().project.use.baseURL!).host

/** Before the first page only: a shirt in the cart and, when asked, a session in this browser. */
async function seed(page: Page, { signedIn }: { signedIn: boolean }) {
  await page.addInitScript(
    ([cartKey, cart, sessionKey, session]) => {
      if (sessionStorage.getItem('seeded')) return
      localStorage.setItem(cartKey!, cart!)
      if (session) localStorage.setItem(sessionKey!, session)
      sessionStorage.setItem('seeded', '1')
    },
    [
      `souqly:cart:${host()}/demo`,
      JSON.stringify([{ product_id: SHIRT, variant_id: S, quantity: 1 }]),
      `souqly:session:${host()}/demo`,
      signedIn ? JSON.stringify(storedSession()) : '',
    ],
  )
}

async function signIn(page: Page) {
  await page.getByLabel('رقم الموبايل').fill(ACCOUNT_PHONE)
  await page.getByLabel('كلمة السر', { exact: true }).fill(ACCOUNT_PASSWORD)
  await page.getByRole('button', { name: 'دخول', exact: true }).click()
}

test.describe('account', () => {
  test('sign in, my orders, an address, the profile, sign out', async ({ page }) => {
    await mockAccount(page)
    await page.goto('/account')
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
    await expect(page.getByRole('heading', { level: 1, name: 'أهلًا بعودتك' })).toBeVisible()
    await signIn(page)

    await expect(page.getByRole('heading', { level: 1, name: 'طلباتي' })).toBeVisible()
    await expect(page.getByText('أهلًا، منى سامي')).toBeVisible()
    await expect(page.getByText('طلب #10482')).toBeVisible()
    await expect(page.getByRole('link', { name: 'التفاصيل' })).toHaveAttribute('href', '/orders/track/demo-token')

    const nav = page.getByRole('navigation', { name: 'حسابي' })
    await nav.getByRole('link', { name: 'عناويني' }).click()
    await expect(page).toHaveURL(/\/account\/addresses$/)
    await expect(page.getByText('الافتراضي')).toBeVisible()
    await page.getByRole('button', { name: 'عنوان جديد' }).click()
    await page.getByLabel(/المدينة/).fill('الجيزة')
    await page.getByLabel(/الشارع/).fill('شارع الهرم')
    await page.getByRole('button', { name: 'احفظ' }).click()
    await expect(page.getByText(/شارع الهرم/)).toBeVisible()

    await nav.getByRole('link', { name: 'بياناتي والأمان' }).click()
    await expect(page).toHaveURL(/\/account\/profile$/)
    await expect(page.getByText('+20 100 123 4567')).toBeVisible()
    await page.getByLabel(/الاسم/).fill('منى علي')
    await page.getByRole('button', { name: 'احفظ' }).click()
    await expect(page.getByText('اتحفظ')).toBeVisible()
    await expect(page.getByText('أهلًا، منى علي')).toBeVisible()

    await nav.getByRole('button', { name: 'تسجيل الخروج' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'أهلًا بعودتك' })).toBeVisible()
    expect(await page.evaluate((key) => localStorage.getItem(key), `souqly:session:${host()}/demo`)).toBeNull()
  })

  test('checkout signed in: no name or phone, the saved address, and the order goes with the session', async ({ page }) => {
    await seed(page, { signedIn: true })
    await mockAccount(page)
    await mockQuotes(page)
    const sent = await mockOrders(page)
    await page.goto('/checkout')
    await expect(page.getByText('بتطلب باسم منى سامي')).toBeVisible()
    await expect(page.getByLabel(/الاسم بالكامل/)).toHaveCount(0)
    await expect(page.getByLabel(/المدينة/)).toHaveValue('القاهرة')
    await page.getByRole('button', { name: 'تأكيد الطلب' }).click()
    await expect(page).toHaveURL(/\/orders\/track\/demo-token\?placed=1$/)
    expect(sent).toHaveLength(1)
    expect(sent[0]!.headers()['authorization']).toBe(`Bearer ${SESSION_TOKEN}`)
    expect(sent[0]!.postDataJSON()).not.toHaveProperty('customer')
  })

  test('a session that ended at checkout: told why, the fields back, and signing in returns to checkout', async ({ page }) => {
    await seed(page, { signedIn: true })
    await mockAccount(page)
    await mockQuotes(page)
    await mockOrders(page, { orders: [{ status: 401, body: { success: false, message: 'x', data: null, errors: null, code: 'unauthenticated' } }] })
    await page.goto('/checkout')
    await expect(page.getByLabel(/المدينة/)).toHaveValue('القاهرة')
    await page.getByRole('button', { name: 'تأكيد الطلب' }).click()
    const alert = page.getByRole('region', { name: 'ملخص الطلب' }).getByRole('alert')
    await expect(alert).toContainText('جلستك انتهت')
    await expect(page.getByLabel(/الاسم بالكامل/)).toBeVisible()
    await alert.getByRole('link', { name: 'ادخل' }).click()
    await expect(page).toHaveURL(/\/account\/login\?next=checkout$/)
    await signIn(page)
    await expect(page).toHaveURL(/\/checkout$/)
    await expect(page.getByText('بتطلب باسم منى سامي')).toBeVisible()
  })
})
