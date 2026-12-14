import type { StorefrontTheme } from '@/core'
import { describe, expect, it } from 'vitest'
import fixture from '@/core/test/fixtures/theme.demo.json'
import { PLATFORM_TOKEN_NAMES } from '@/core'
import { contrastRatio, naseemPlatformTokens, naseemTokens } from './tokens'

const theme = fixture as unknown as StorefrontTheme
const withSettings = (settings: Record<string, unknown>, brandColor?: string): StorefrontTheme => ({
  ...theme,
  settings: { ...theme.settings, ...settings } as StorefrontTheme['settings'],
  brand: { ...theme.brand, color_primary: { source: 'custom', value: brandColor ?? theme.brand.color_primary.value } },
})

describe('naseemTokens', () => {
  it('maps the demo settings', () => {
    const t = naseemTokens(theme)
    expect(t['--primary']).toBe('#0F766E')
    expect(t['--accent']).toBe('#F59E0B')
    expect(t['--ink']).toBe('#111827')
    expect(t['--bg']).toBe('#FFFFFF')
    expect(t['--r']).toBe('8px')
    expect(t['--container']).toBe('1280px')
  })

  it('primary comes from brand, not settings', () => {
    expect(naseemTokens(withSettings({ color_primary: '#000000' }, '#1D4ED8'))['--primary']).toBe('#1D4ED8')
  })

  it('container widths', () => {
    expect(naseemTokens(withSettings({ container_width: 'wide' }))['--container']).toBe('1440px')
    expect(naseemTokens(withSettings({ container_width: 'narrow' }))['--container']).toBe('1080px')
    expect(naseemTokens(withSettings({ container_width: 'giant' }))['--container']).toBe('1280px')
  })

  it('radius is clamped', () => {
    expect(naseemTokens(withSettings({ radius: 99 }))['--r']).toBe('32px')
  })

  it('text on primary stays readable', () => {
    expect(naseemTokens(theme)['--on-primary']).toBe('#FFFFFF')
    expect(naseemTokens(withSettings({}, '#FDE68A'))['--on-primary']).toBe('#111827')
  })

  it('text on primary reads on both stops of the brand gradient', () => {
    for (const brand of ['#0F766E', '#FDE68A', '#1D4ED8', '#808080', '#000000', '#FFFFFF', '#E11D48']) {
      const t = naseemTokens(withSettings({}, brand))
      expect(t['--primary-2']).toMatch(/^#[0-9A-F]{6}$/)
      expect(contrastRatio(t['--on-primary']!, t['--primary-2']!)).toBeGreaterThanOrEqual(
        Math.min(4.5, contrastRatio(t['--on-primary']!, t['--primary']!)),
      )
    }
    expect(naseemTokens(theme)['--primary-2']).not.toBe('#0F766E')
  })

  describe('the brand gradient: primary to the merchant\'s secondary', () => {
    const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]

    it('ends on the secondary itself when the text already reads on it', () => {
      const t = naseemTokens(withSettings({ color_secondary: '#7C3AED' }, '#0F766E'))
      expect(t['--primary-2']).toBe('#7C3AED')
    })

    it('a secondary too light for white text is darkened, keeping its hue', () => {
      const t = naseemTokens(theme) // teal + amber
      expect(t['--on-primary']).toBe('#FFFFFF')
      expect(contrastRatio('#FFFFFF', t['--primary-2']!)).toBeGreaterThanOrEqual(4.5)
      const [r, g, b] = rgb(t['--primary-2']!)
      expect(r).toBeGreaterThan(g) // still amber, not teal
      expect(g).toBeGreaterThan(b)
    })

    it('a secondary too dark for dark text is lightened, keeping its hue', () => {
      const t = naseemTokens(withSettings({ color_secondary: '#1E3A8A' }, '#FDE68A'))
      expect(t['--on-primary']).toBe('#111827')
      expect(contrastRatio('#111827', t['--primary-2']!)).toBeGreaterThanOrEqual(4.5)
      const [r, , b] = rgb(t['--primary-2']!)
      expect(b).toBeGreaterThan(r) // still blue
    })
  })

  it('accent text passes 4.5:1 on the background', () => {
    const t = naseemTokens(theme)
    expect(contrastRatio(t['--accent-text']!, '#FFFFFF')).toBeGreaterThanOrEqual(4.5)
    const light = naseemTokens(withSettings({ color_secondary: '#FDE047', color_background: '#F6F8F7' }))
    expect(contrastRatio(light['--accent-text']!, '#F6F8F7')).toBeGreaterThanOrEqual(4.5)
  })

  it('bad values fall back to defaults', () => {
    const t = naseemTokens(withSettings({ color_secondary: 'red;}', color_text: 7, color_background: null }, 'nope'))
    expect(t['--primary']).toBe('#0F766E')
    expect(t['--accent']).toBe('#F59E0B')
    expect(t['--ink']).toBe('#10201C')
    expect(t['--bg']).toBe('#F6F8F7')
  })
})

describe('naseemPlatformTokens', () => {
  it('fills every platform token from the theme tokens', () => {
    const t = naseemTokens(theme)
    const p = naseemPlatformTokens(theme)
    expect(Object.keys(p).sort()).toEqual([...PLATFORM_TOKEN_NAMES].sort())
    expect(p['--plt-primary']).toBe(t['--primary'])
    expect(p['--plt-primary-2']).toBe(t['--primary-2'])
    expect(p['--plt-on-primary']).toBe(t['--on-primary'])
    expect(p['--plt-text']).toBe(t['--ink'])
    expect(p['--plt-bg']).toBe(t['--bg'])
    expect(p['--plt-radius']).toBe(t['--r'])
    expect(p['--plt-font']).toBe('var(--font-sans)')
  })

  it('keeps the danger colour readable, even on a dark background', () => {
    for (const bg of ['#FFFFFF', '#111111', '#7F1D1D']) {
      const p = naseemPlatformTokens(withSettings({ color_background: bg, color_text: '#EEEEEE' }))
      expect(contrastRatio(p['--plt-danger']!, p['--plt-surface']!)).toBeGreaterThanOrEqual(4.5)
    }
  })
})
