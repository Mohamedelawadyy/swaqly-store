import { expect, test, type Page } from '@playwright/test'
import { mockAccount, SESSION_TOKEN, storedSession } from './account-mock'
import { mockOrders } from './order-mock'
import { mockQuotes } from './quote-mock'
import { mockRewards } from './rewards-mock'

const SHIRT = '01a20f95-7cdb-7cb8-8b9a-68a2364ee8f2'
const S = '01a20f95-7ce1-7b7c-837f-21a10e7ab98b'
const host = () => new URL(test.info().project.use.baseURL!).host
const summary = (page: Page) => page.getByRole('region', { name: 'ملخص الطلب' })
/** A number as this browser may write it in Arabic: Arabic digits or Latin ones, with or without a separator. */
const n = (k: number) => `(?:${[new Intl.NumberFormat('ar-u-nu-arab').format(k), new Intl.NumberFormat('en').format(k), String(k)].join('|')})`
const exactly = (source: string) => new RegExp(`^${source}$`)
const refCookie = async (page: Page) => (await page.context().cookies()).find((c) => c.name === 'souqly_ref')?.value

/** Before the first page only: a shirt in the cart and, when asked, a session in this browser. */
async function seed(page: Page, { signedIn, cart = true }: { signedIn: boolean; cart?: boolean }) {
  await page.addInitScript(
    ([cartKey, items, sessionKey, session]) => {
      if (sessionStorage.getItem('seeded')) return
      if (items) localStorage.setItem(cartKey!, items)
      if (session) localStorage.setItem(sessionKey!, session)
      sessionStorage.setItem('seeded', '1')
    },
    [
      `souqly:cart:${host()}/demo`,
      cart ? JSON.stringify([{ product_id: SHIRT, variant_id: S, quantity: 1 }]) : '',
      `souqly:session:${host()}/demo`,
      signedIn ? JSON.stringify(storedSession()) : '',
    ],
  )
}

test.describe('account, round two', () => {
  test('points into credit, and the statement', async ({ page }) => {
    await seed(page, { signedIn: true, cart: false })
    await mockAccount(page)
    await mockRewards(page)
    await page.goto('/account/rewards')
    await expect(page.getByRole('heading', { level: 1, name: 'نقاطي ورصيدي' })).toBeVisible()
    await expect(page.getByText(exactly(n(1260)))).toBeVisible()
    await page.getByLabel(/حوّل نقط لرصيد/).fill('1000')
    await page.getByRole('button', { name: /حوّل لـ/ }).click()
    await expect(page.getByRole('status').filter({ hasText: 'ضفنا' })).toBeVisible()
    await expect(page.getByRole('list', { name: 'كشف الحساب' }).getByRole('listitem').first()).toBeVisible()
  })

  test('the invite link carries the code', async ({ page }) => {
    await seed(page, { signedIn: true, cart: false })
    await mockAccount(page)
    await mockRewards(page)
    await page.goto('/account/invite')
    await expect(page.getByText('K7MNP2QR')).toBeVisible()
    await expect(page.getByLabel('رابط الدعوة')).toHaveValue(/\/\?ref=K7MNP2QR$/)
  })

  test('a friend link: from the home page to the order, the code goes with it and is then forgotten', async ({ page }) => {
    await seed(page, { signedIn: false })
    const quotes = await mockQuotes(page)
    const sent = await mockOrders(page)
    await page.goto('/?ref=friend50')
    expect(await refCookie(page)).toBe('FRIEND50')
    await page.goto('/checkout')
    await expect(summary(page).getByText('خصم دعوة صاحبك (FRIEND50)')).toBeVisible()
    expect(quotes.at(-1)!.postDataJSON()).toMatchObject({ referral_code: 'FRIEND50' })
    await page.getByLabel(/الاسم بالكامل/).fill('منى أحمد')
    await page.getByLabel(/رقم الموبايل/).fill('01001234567')
    await page.getByLabel(/المدينة/).fill('القاهرة')
    await page.getByLabel(/الشارع/).fill('شارع التحرير')
    await page.getByRole('button', { name: 'تأكيد الطلب' }).click()
    await expect(page).toHaveURL(/\/orders\/track\/demo-token\?placed=1$/)
    expect(sent[0]!.postDataJSON()).toMatchObject({ referral_code: 'FRIEND50' })
    expect(await refCookie(page)).toBeUndefined()
  })

  test('«use my credit» at checkout: the part it pays, and the order asks for it', async ({ page }) => {
    await seed(page, { signedIn: true })
    await mockAccount(page)
    await mockQuotes(page)
    const sent = await mockOrders(page)
    await page.goto('/checkout')
    await expect(page.getByLabel(/المدينة/)).toHaveValue('القاهرة')
    await page.getByRole('checkbox', { name: /استخدم رصيدي/ }).check()
    await expect(summary(page).getByTestId('plt-credit')).toContainText('من رصيدك')
    await page.getByRole('button', { name: 'تأكيد الطلب' }).click()
    await expect(page).toHaveURL(/\/orders\/track\/demo-token\?placed=1$/)
    expect(sent[0]!.headers()['authorization']).toBe(`Bearer ${SESSION_TOKEN}`)
    expect(sent[0]!.postDataJSON()).toMatchObject({ use_credit: true })
  })

  test('a review with a photo, then changed, then deleted', async ({ page }) => {
    await seed(page, { signedIn: true, cart: false })
    await mockAccount(page)
    await mockRewards(page)
    await page.goto('/account/reviews')
    const shirt = page.getByRole('listitem').filter({ hasText: 'قميص قطن أبيض' })
    await shirt.getByRole('link', { name: 'قيّم' }).click()
    await expect(page).toHaveURL(new RegExp(`/account/reviews/write/${SHIRT}$`))
    await expect(page.getByRole('heading', { level: 1, name: 'اكتب تقييم' })).toBeVisible()
    await page.getByRole('radio', { name: 'كويس' }).check({ force: true })
    await page.getByLabel(/العنوان/).fill('قماشة حلوة')
    await page.getByLabel('ضيف صورة').setInputFiles({ name: 'shirt.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('fake-jpeg') })
    await expect(page.getByRole('img', { name: exactly(`صورة ${n(1)}`) })).toBeAttached()
    await page.getByRole('button', { name: 'ابعت التقييم' }).click()
    await expect(page.getByText('شكرًا! تقييمك هيظهر بعد ما المتجر يراجعه')).toBeVisible()
    await expect(page.getByRole('link', { name: 'قيّم المنتج اللي بعده' })).toHaveAttribute('href', '/account/reviews/write/mock-product-mug')

    await page.getByRole('link', { name: 'ارجع لتقييماتي' }).click()
    await page.getByRole('tab', { name: exactly(`اتقيّمت \\(${n(2)}\\)`) }).click()
    const written = page.getByRole('listitem').filter({ hasText: 'قميص قطن أبيض' })
    await expect(written.getByText('مستني مراجعة المتجر')).toBeVisible()
    await written.getByRole('link', { name: 'عدّل' }).click()
    await expect(page.getByRole('radio', { name: 'كويس' })).toBeChecked()
    await expect(page.getByRole('img', { name: exactly(`صورة ${n(1)}`) })).toBeAttached()
    await page.getByLabel(/العنوان/).fill('قماشة حلوة جدًا')
    await page.getByRole('button', { name: 'احفظ التعديل' }).click()
    await expect(page.getByText('شكرًا! تقييمك هيظهر بعد ما المتجر يراجعه')).toBeVisible()

    await page.getByRole('link', { name: 'ارجع لتقييماتي' }).click()
    await page.getByRole('tab', { name: exactly(`اتقيّمت \\(${n(2)}\\)`) }).click()
    const again = page.getByRole('listitem').filter({ hasText: 'قميص قطن أبيض' })
    await expect(again.getByText('قماشة حلوة جدًا')).toBeVisible()
    await again.getByRole('button', { name: 'احذف' }).click()
    await again.getByRole('button', { name: 'أيوه، احذفه' }).click()
    await expect(page.getByRole('tab', { name: exactly(`اتقيّمت \\(${n(1)}\\)`) })).toBeVisible()
    await expect(page.getByRole('tab', { name: exactly(`مستني تقييمك \\(${n(2)}\\)`) })).toBeVisible()
  })
})
