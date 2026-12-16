#!/usr/bin/env node
// Size budget (spec §8): the JavaScript a page loads from /_next/static and its theme stylesheet, gzipped, against a
// limit. Runs against a started production server:
//   node tooling/check-budgets.mjs [url ...]   (default: /, /products/white-cotton-shirt and /cart on :3123)
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

// JS: React DOM (~72 KB) and the Next router (~49 KB) are a fixed floor of about 125 KB; the rest is ours. Measured
// 153 KB on the M1 home page, the mobile menu's dialog (~20 KB) included.
export const BUDGETS = { jsKb: 170, cssKb: 25 }

const attr = (html, tag, name) =>
  [...html.matchAll(new RegExp(`<${tag}\\b[^>]*\\b${name}="([^"]+)"`, 'g'))].map((m) => m[1].replaceAll('&amp;', '&'))

/** @param {string} html @param {(path: string) => Promise<string>} fetcher @param {{jsKb:number, cssKb:number}} budgets */
export async function measure(html, fetcher, budgets = BUDGETS) {
  // A noModule script (legacy polyfills) is downloaded only by browsers without module support.
  const modern = html.replace(/<script\b[^>]*\bnoModule\b[^>]*>/gi, '')
  const js = [...new Set(attr(modern, 'script', 'src').filter((s) => s.startsWith('/_next/static/')))]
  const css = [...new Set(attr(html, 'link', 'href').filter((s) => s.startsWith('/themes/') && s.endsWith('.css')))]
  const size = async (files) => {
    let bytes = 0
    for (const file of files) bytes += gzipSync(Buffer.from(await fetcher(file))).length
    return Math.round((bytes / 1024) * 10) / 10
  }
  const jsKb = await size(js)
  const cssKb = await size(css)
  return {
    js: { files: js, gzipKb: jsKb, budgetKb: budgets.jsKb },
    css: { files: css, gzipKb: cssKb, budgetKb: budgets.cssKb },
    ok: jsKb <= budgets.jsKb && cssKb <= budgets.cssKb,
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  // One or more pages; by default the home page, the demo product page, the cart, the checkout and the order page.
  const urls =
    process.argv.length > 2
      ? process.argv.slice(2)
      : ['/', '/products/white-cotton-shirt', '/categories/men', '/search?q=shirt', '/cart', '/checkout', '/orders/track/demo-token', '/orders', '/pages/about-us', '/unsubscribe/unsub-demo-on', '/account'].map((p) => `http://localhost:3123${p}`)
  let ok = true
  for (const url of urls) {
    const base = new URL(url)
    const html = await (await fetch(base)).text()
    const result = await measure(html, async (p) => (await fetch(new URL(p, base))).text())
    console.log(base.pathname)
    console.log(`  JS  ${result.js.gzipKb} KB gzip (budget ${result.js.budgetKb}) in ${result.js.files.length} files`)
    console.log(`  CSS ${result.css.gzipKb} KB gzip (budget ${result.css.budgetKb}) in ${result.css.files.length} files`)
    ok &&= result.ok
  }
  if (!ok) {
    console.error('✘ over budget')
    process.exit(1)
  }
  console.log('✔ within budget')
}
