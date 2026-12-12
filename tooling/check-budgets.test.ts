import { describe, expect, it } from 'vitest'
import { measure } from './check-budgets.mjs'

const html = `<html><head>
<link rel="stylesheet" href="/themes/souqly-basic/abc12345.css" precedence="theme">
<script src="/_next/static/chunks/a.js" async></script>
<script src="/_next/static/chunks/b.js" async></script>
<script src="https://other.test/x.js"></script>
</head></html>`

const files: Record<string, string> = {
  '/_next/static/chunks/a.js': 'a'.repeat(1000),
  '/_next/static/chunks/b.js': 'b'.repeat(1000),
  '/themes/souqly-basic/abc12345.css': 'c'.repeat(1000),
}
const fetcher = async (path: string) => files[path] ?? ''

describe('measure', () => {
  it('sums gzip sizes of the page’s own scripts and theme stylesheet', async () => {
    const result = await measure(html, fetcher, { jsKb: 90, cssKb: 25 })
    expect(result.js.files).toEqual(['/_next/static/chunks/a.js', '/_next/static/chunks/b.js'])
    expect(result.css.files).toEqual(['/themes/souqly-basic/abc12345.css'])
    expect(result.js.gzipKb).toBeGreaterThan(0)
    expect(result.ok).toBe(true)
  })

  it('does not count noModule scripts: only browsers without modules download them', async () => {
    const withLegacy = html.replace('</head>', '<script src="/_next/static/chunks/polyfills.js" noModule=""></script></head>')
    const result = await measure(withLegacy, fetcher, { jsKb: 90, cssKb: 25 })
    expect(result.js.files).toEqual(['/_next/static/chunks/a.js', '/_next/static/chunks/b.js'])
  })

  it('fails when over budget', async () => {
    const result = await measure(html, fetcher, { jsKb: 0.001, cssKb: 25 })
    expect(result.ok).toBe(false)
  })
})
