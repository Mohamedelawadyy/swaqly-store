import { describe, expect, it } from 'vitest'
import { cssVarsToStyleTag, safe } from './css-vars'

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
