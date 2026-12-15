import type { ThemeShell } from '@/core'

/**
 * Backend theme key → the theme's shell (layout, stylesheet, tokens), for the store layout. Its own registry: the
 * full one (registry.ts) imports the templates, and anything this file reaches ends up in every page's scripts.
 */
const shells: Record<string, () => Promise<{ default: ThemeShell }>> = {
  'souqly-basic': () => import('./naseem/shell'),
}

const FALLBACK = 'souqly-basic'

export async function loadThemeShell(key: string): Promise<ThemeShell> {
  const load = shells[key]
  if (!load) {
    console.error('[storefront] unknown_theme', { key })
    return (await shells[FALLBACK]!()).default
  }
  return (await load()).default
}
