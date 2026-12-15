import type { ThemeModule } from '@/core'
import stylesheet from './dist/stylesheet.json'
import { ThemeLayout } from './layout/theme-layout'
import manifest from './manifest.json'
import { sections } from './sections'
import { CategoryTemplate } from './templates/category'
import { IndexTemplate } from './templates/index'
import { NotFoundTemplate } from './templates/not-found'
import { ProductTemplate } from './templates/product'
import { SearchTemplate } from './templates/search'
import { naseemPlatformTokens, naseemTokens } from './tokens'

/** Naseem: the storefront's design for the backend theme souqly-basic. */
const naseem: ThemeModule = {
  key: manifest.theme,
  stylesheet,
  tokens: naseemTokens,
  platformTokens: naseemPlatformTokens,
  // One weight of the Arabic face, the one the first screen's body text needs; the rest load on use.
  fontPreloads: () => [{ href: `/themes/${manifest.theme}/fonts/plex-arabic-arabic-400.woff2`, type: 'font/woff2' }],
  Layout: ThemeLayout,
  templates: { index: IndexTemplate, product: ProductTemplate, category: CategoryTemplate, search: SearchTemplate, not_found: NotFoundTemplate },
  sections,
}

export default naseem
