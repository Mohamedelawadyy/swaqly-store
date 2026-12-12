import { describe, expect, it } from 'vitest'
import { cssVarsToStyleTag, safe, styleKey } from './css-vars'

describe('safe values', () => {
  it('colours', () => {
    expect(safe.color('#0F766E', '#000000')).toBe('#0F766E')
    expect(safe.color('red;}</style><script>', '#000000')).toBe('#000000')
    expect(safe.color('#0F766E80', '#000000')).toBe('#000000')
    expect(safe.color(42, '#000000')).toBe('#000000')
  })
  it('pixels', () => {
    expect(safe.px(8, 0, 32, 12)).toBe('8px')
    expect(safe.px(999, 0, 32, 12)).toBe('32px')
    expect(safe.px(-4, 0, 32, 12)).toBe('0px')
    expect(safe.px('8', 0, 32, 12)).toBe('12px')
    expect(safe.px(Number.NaN, 0, 32, 12)).toBe('12px')
  })
  it('one of', () => {
    expect(safe.oneOf('wide', ['normal', 'wide'], 'normal')).toBe('wide')
    expect(safe.oneOf('huge', ['normal', 'wide'], 'normal')).toBe('normal')
  })
})

describe('cssVarsToStyleTag', () => {
  it('writes a :root rule', () => {
    expect(cssVarsToStyleTag({ '--primary': '#0F766E', '--r': '8px' })).toBe(':root{--primary:#0F766E;--r:8px}')
  })
  it('refuses anything that could break out of the rule', () => {
    for (const bad of ['a;b', 'a}b', 'a{b', 'a<b', 'a\\b']) {
      expect(() => cssVarsToStyleTag({ '--x': bad })).toThrow()
    }
    expect(() => cssVarsToStyleTag({ '--x y': '1' } as never)).toThrow()
  })
})

describe('styleKey', () => {
  it('is the same for the same css and changes when a value changes', () => {
    const a = cssVarsToStyleTag({ '--accent': '#0F766E' })
    const b = cssVarsToStyleTag({ '--accent': '#B91C1C' })
    expect(styleKey(a)).toBe(styleKey(a))
    expect(styleKey(a)).not.toBe(styleKey(b))
    expect(styleKey(a)).toMatch(/^[a-z0-9]+$/)
  })
})
