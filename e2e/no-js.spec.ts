import { expect, test } from '@playwright/test'

import { cartCopy } from '../src/platform-ui/cart/copy'

// A visitor with JavaScript off, or a crawler that reads the HTML only,
// must see the page's content, not hidden streamed blocks.
test.describe('store pages without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  for (const path of ['/', '/products/basic-t-shirt', '/categories/men', '/pages/about-us']) {
    test(`${path} shows its heading and footer`, async ({ page }) => {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByRole('contentinfo')).toBeVisible()
    })
  }

  // Chromium with JavaScript off in Playwright does not draw <noscript>, so read the HTML: the note must sit in <main>
  // itself, not in a hidden block streamed in after it.
  test('the cart says it needs JavaScript', async ({ request }) => {
    const html = await (await request.get('/cart')).text()
    const start = html.indexOf('<main')
    expect(html.slice(0, start)).not.toContain('<div hidden id="S:')
    const main = html.slice(start, html.indexOf('</main>'))
    expect(main).toContain(
      `<noscript><style>[data-plt-waiting]{display:none}</style><p class="plt-cart__loading">${cartCopy('ar').needsJs}</p></noscript>`,
    )
  })
})
