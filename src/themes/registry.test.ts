import { afterEach, describe, expect, it, vi } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { loadTheme } from './registry'

afterEach(() => vi.restoreAllMocks())

describe('loadTheme', { timeout: 30_000 }, () => {
  it('souqly-basic is Naseem', async () => {
    expect((await loadTheme('souqly-basic')).key).toBe('souqly-basic')
  })

  it('an unknown theme falls back to Naseem and is logged', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await loadTheme('nope')).key).toBe('souqly-basic')
    expect(error).toHaveBeenCalledWith('[storefront] unknown_theme', { key: 'nope' })
  })
})

describe('loadThemeShell', { timeout: 30_000 }, () => {
  it('souqly-basic is Naseem, and an unknown theme falls back to it', async () => {
    const { loadThemeShell } = await import('./shell-registry')
    expect((await loadThemeShell('souqly-basic')).key).toBe('souqly-basic')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await loadThemeShell('nope')).key).toBe('souqly-basic')
  })

  it('reaches no page template, so their islands stay out of every page (checkout included)', () => {
    const seen = new Set<string>()
    const visit = (file: string) => {
      if (seen.has(file)) return
      seen.add(file)
      const source = readFileSync(file, 'utf8')
      for (const m of source.matchAll(/(?:^import\s+(?!type\b)[^'"]*?from\s+|import\()\s*['"](\.[^'"]+)['"]/gm)) {
        const base = path.resolve(path.dirname(file), m[1]!)
        const hit = [base + '.tsx', base + '.ts', path.join(base, 'index.ts')].find((c) => existsSync(c))
        if (hit) visit(hit)
      }
    }
    visit(path.resolve('src/themes/shell-registry.ts'))
    const reached = [...seen].map((f) => path.relative(path.resolve('src/themes'), f).replaceAll('\\', '/'))
    expect(reached.filter((f) => /\/(templates|catalog)\/|product-main|sections\/index/.test(f) || f.endsWith('naseem/index.ts'))).toEqual([])
    expect(reached).toContain('naseem/shell.ts')
  })
})
