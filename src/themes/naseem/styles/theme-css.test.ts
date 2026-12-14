import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const css = fs.readFileSync(path.join(__dirname, 'theme.css'), 'utf8')
const utility = (name: string) => css.match(new RegExp(`@utility ${name} \\{([^}]*)\\}`))?.[1] ?? ''

describe('the brand gradient in theme.css', () => {
  it('runs through OKLCH, so the middle keeps its colour instead of going muddy', () => {
    expect(utility('bg-brand')).toMatch(/linear-gradient\(135deg in oklch, var\(--primary\)[^;]*var\(--primary-2\)/)
  })

  it('keeps a plain sRGB gradient first, for browsers that do not know "in oklch"', () => {
    const body = utility('bg-brand')
    const plain = body.indexOf('linear-gradient(135deg, var(--primary)')
    expect(plain).toBeGreaterThan(-1)
    expect(plain).toBeLessThan(body.indexOf('in oklch'))
  })
})
