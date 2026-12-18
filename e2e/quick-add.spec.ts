import { expect, test } from '@playwright/test'

const TEE = 'تيشيرت أساسي'
const SHIRT = 'قميص قطن أبيض'

test.describe('quick add on product cards', () => {
  test('«+» on a product with nothing to choose adds it and stays on the page', async ({ page }) => {
    await page.goto('/')
    const add = page.getByRole('button', { name: `أضف ${TEE} للسلة` }).first()
    await add.click()
    await expect(page.getByRole('link', { name: 'السلة (1)' })).toBeVisible()
    await expect(page).toHaveURL(/\/$/)
    await add.click()
    await expect(page.getByRole('link', { name: 'السلة (2)' })).toBeVisible()
  })

  test('a product with sizes has no «+»', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: `أضف ${TEE} للسلة` }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: `أضف ${SHIRT} للسلة` })).toHaveCount(0)
  })

  test('without JavaScript there is no «+» in the page', async ({ request }) => {
    const html = await (await request.get('/')).text()
    // The label is in the page's data for the island; the button itself is not drawn.
    expect(html).not.toMatch(new RegExp(`<button[^>]*aria-label="أضف ${TEE} للسلة"`))
    expect(html).toContain(TEE)
  })
})
