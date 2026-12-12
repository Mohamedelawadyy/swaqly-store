import type { ThemeModule } from '@/core'

/**
 * Backend theme key → the theme folder that draws it. import() makes each theme its own chunk, loaded only when a
 * store uses it. A new theme is one line here.
 */
const registry: Record<string, () => Promise<{ default: ThemeModule }>> = {
  'souqly-basic': () => import('./naseem'),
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
