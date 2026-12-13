import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const THEMES = path.resolve('src/themes')
const PLATFORM_UI = path.resolve('src/platform-ui')

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name)
    if (statSync(full).isDirectory()) return name === 'dist' ? [] : files(full)
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : []
  })
}

/** The specifiers of value imports (type-only ones vanish when compiled). */
function valueImports(source: string): string[] {
  return [...source.matchAll(/^import\s+(?!type\b)[^'"]*?from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1]!)
}

function resolveLocal(from: string, spec: string): string | null {
  if (!spec.startsWith('.')) return null
  const base = path.resolve(path.dirname(from), spec)
  for (const candidate of [base + '.tsx', base + '.ts', path.join(base, 'index.ts')]) {
    try {
      if (statSync(candidate).isFile()) return candidate
    } catch {
      // not this extension: try the next
    }
  }
  return null
}

/**
 * The @/core barrel re-exports modules that use zod: imported as a value from code that runs in the browser, it puts
 * ~30 KB of zod in the page (measured 154 → 186 KB). Client code imports the narrow path instead, e.g.
 * @/core/modules/cart or @/core/shared/money.
 */
describe('client code', () => {
  it('never imports a value from the @/core barrel, directly or through the theme files it uses', () => {
    const clientFiles = [...files(THEMES), ...files(PLATFORM_UI)].filter((f) => /^\s*['"]use client['"]/.test(readFileSync(f, 'utf8')))
    expect(clientFiles.length).toBeGreaterThan(0)
    const offenders: string[] = []
    const seen = new Set<string>()
    const visit = (file: string, via: string) => {
      if (seen.has(file)) return
      seen.add(file)
      for (const spec of valueImports(readFileSync(file, 'utf8'))) {
        if (spec === '@/core') offenders.push(`${path.relative(THEMES, file)} (from ${via})`)
        const local = resolveLocal(file, spec)
        if (local) visit(local, via)
      }
    }
    for (const f of clientFiles) visit(f, path.relative(THEMES, f))
    expect(offenders).toEqual([])
  })
})
