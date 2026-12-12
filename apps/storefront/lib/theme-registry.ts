import type { ThemeModule } from '@souqly/core'

/** Backend theme key → the package that draws it. Each is imported only when a store uses it. */
const registry: Record<string, () => Promise<{ default: ThemeModule }>> = {
  'souqly-basic': () => import('@souqly/theme-naseem'),
}

const FALLBACK = 'souqly-basic'

export async function loadTheme(key: string): Promise<ThemeModule> {
  const load = registry[key]
  if (!load) {
    console.error('[storefront] unknown_theme', { key })
    return (await registry[FALLBACK]!()).default
  }
  return (await load()).default
}
