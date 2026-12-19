import { expect, test } from '@playwright/test'

const ORIGIN = 'http://localhost:3210'

test.describe('search engines and shared links', () => {
  test('robots.txt keeps private pages out and names the sitemap', async ({ request }) => {
    const res = await request.get('/robots.txt')
    expect(res.status()).toBe(200)
    const text = await res.text()
    expect(text).toContain('Disallow: /checkout\n')
    expect(text).toContain('Disallow: /en/account\n')
    expect(text).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`)
  })

  test('sitemap.xml lists the products in both languages', async ({ request }) => {
    const res = await request.get('/sitemap.xml')
    expect(res.status()).toBe(200)
    expect(res.headers()['content-type']).toContain('application/xml')
    const xml = await res.text()
    expect(xml).toContain(`<loc>${ORIGIN}/</loc>`)
    expect(xml).toContain(`<loc>${ORIGIN}/products/basic-t-shirt</loc>`)
    expect(xml).toContain(`<loc>${ORIGIN}/en/products/basic-t-shirt</loc>`)
    expect(xml).toContain(`<loc>${ORIGIN}/categories/men</loc>`)
  })

  test('a product page tells a shared link what it is', async ({ page }) => {
    await page.goto('/products/basic-t-shirt')
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'product')
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', `${ORIGIN}/products/basic-t-shirt`)
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /^https:\/\//)
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image')
  })

  test('the home page is a website, in Arabic', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'website')
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'ar_EG')
  })
})
