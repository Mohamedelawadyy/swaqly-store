import type { ThemeShell } from '@/core'
import stylesheet from './dist/stylesheet.json'
import { ThemeLayout } from './layout/theme-layout'
import manifest from './manifest.json'
import { naseemPlatformTokens, naseemTokens } from './tokens'

/**
 * What the store layout needs from Naseem on every page: stylesheet, tokens, fonts and the header/footer layout. Kept
 * apart from the templates so the layout's scripts carry no page's islands (spec budgets: checkout is near 170 KB).
 */
const shell: ThemeShell = {
  key: manifest.theme,
  stylesheet,
  tokens: naseemTokens,
  platformTokens: naseemPlatformTokens,
  // One weight of the Arabic face, the one the first screen's body text needs; the rest load on use.
  fontPreloads: () => [{ href: `/themes/${manifest.theme}/fonts/plex-arabic-arabic-400.woff2`, type: 'font/woff2' }],
  Layout: ThemeLayout,
}

export default shell
