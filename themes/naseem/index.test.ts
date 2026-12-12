import { describe, expect, it } from 'vitest'
import { demo } from './test/fixtures'
import naseem from './index'
import manifest from './manifest.json'

describe('Naseem module', () => {
  it('answers for souqly-basic', () => expect(naseem.key).toBe(manifest.theme))

  it('draws every section its manifest lists', () => {
    for (const s of manifest.sections) expect(naseem.sections[`${s.type}@${s.version}`], `${s.type}@${s.version}`).toBeTypeOf('function')
    expect(Object.keys(naseem.sections)).toHaveLength(manifest.sections.length)
  })

  it('has the home and not-found templates', () => {
    expect(naseem.templates.index).toBeTypeOf('function')
    expect(naseem.templates.not_found).toBeTypeOf('function')
  })

  it('links its built stylesheet and preloads the body font', () => {
    expect(naseem.stylesheet.href).toMatch(/^\/themes\/souqly-basic\/[0-9a-f]{8}\.css$/)
    expect(naseem.fontPreloads(demo.theme())).toEqual([
      { href: '/themes/souqly-basic/fonts/plex-arabic-arabic-400.woff2', type: 'font/woff2' },
    ])
  })
})
