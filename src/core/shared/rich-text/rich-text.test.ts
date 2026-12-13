import { describe, expect, it } from 'vitest'
import { sanitizeRichText } from './rich-text'

const ar = (html: string) => sanitizeRichText(html, 'ar')

describe('sanitizeRichText', () => {
  it('keeps the allowlist', () => {
    expect(ar('<p><strong>x</strong> <em>y</em></p><ul><li>a</li></ul><h2>t</h2>')).toBe(
      '<p><strong>x</strong> <em>y</em></p><ul><li>a</li></ul><h2>t</h2>',
    )
  })

  it('removes scripts with their content', () => {
    expect(ar('<p>a</p><script>alert(1)</script>')).toBe('<p>a</p>')
    expect(ar('<style>p{}</style><p>a</p>')).toBe('<p>a</p>')
  })

  it('drops event handlers and styles', () => {
    expect(ar('<p onclick="x" style="color:red" class="c">a</p>')).toBe('<p>a</p>')
  })

  it('img, svg and iframe are removed', () => {
    expect(ar('<img src=x onerror=alert(1)>')).toBe('')
    expect(ar('<svg onload=alert(1)></svg>')).toBe('')
    expect(ar('<iframe src="//evil.test"></iframe>')).toBe('')
  })

  it('javascript: and backslash links lose their link but keep the text', () => {
    expect(ar('<a href="javascript:alert(1)">x</a>')).toBe('x')
    expect(ar('<a href="/\\evil.test">x</a>')).toBe('x')
    expect(ar('<a href="//evil.test">x</a>')).toBe('x')
    expect(ar('<a>x</a>')).toBe('x')
  })

  it('internal links are localized', () => {
    expect(sanitizeRichText('<a href="/pages/about">x</a>', 'en')).toBe('<a href="/en/pages/about">x</a>')
    expect(ar('<a href="/pages/about" target="_top">x</a>')).toBe('<a href="/pages/about">x</a>')
  })

  it('external links get rel and target', () => {
    expect(ar('<a href="https://wa.me/20100">x</a>')).toBe('<a href="https://wa.me/20100" rel="nofollow noopener" target="_blank">x</a>')
  })

  it('an unknown tag keeps its text', () => {
    expect(ar('<marquee>hi</marquee>')).toBe('hi')
    expect(ar('<span>a</span>')).toBe('a')
  })

  it('one line per <div>, as editors write them, stays one paragraph per line', () => {
    expect(ar('<div>a</div><div>b</div>')).toBe('<p>a</p><p>b</p>')
  })
})
