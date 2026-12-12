/**
 * Merchant settings end up inside a <style> tag (spec §8). Every value goes through `safe` first, and the tag writer
 * refuses anything that could leave the rule anyway: two locks on the same door.
 */
const HEX = /^#[0-9a-fA-F]{6}$/
const VAR_NAME = /^--[a-z0-9-]+$/
const FORBIDDEN = /[;{}<>\\]/

export const safe = {
  color(value: unknown, fallback: string): string {
    return typeof value === 'string' && HEX.test(value) ? value : fallback
  },
  px(value: unknown, min: number, max: number, fallback: number): string {
    const n = typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback
    return `${n}px`
  },
  oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
    return allowed.includes(value as T) ? (value as T) : fallback
  },
}

export type CssVars = Record<`--${string}`, string>

export function cssVarsToStyleTag(vars: CssVars): string {
  const body = Object.entries(vars).map(([name, value]) => {
    if (!VAR_NAME.test(name)) throw new Error(`unsafe css variable name: ${name}`)
    if (FORBIDDEN.test(value)) throw new Error(`unsafe css value for ${name}`)
    return `${name}:${value}`
  })
  return `:root{${body.join(';')}}`
}

/**
 * A short key for a style tag's contents (FNV-1a). React keeps one <style> per href, so keying the
 * tokens by revision alone would keep old colours when they change without a new revision.
 */
export function styleKey(css: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < css.length; i++) {
    hash ^= css.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(36)
}
