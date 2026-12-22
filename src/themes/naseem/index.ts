import type { ThemeModule } from '@/core'
import { sections } from './sections'
import shell from './shell'
import { CategoryTemplate } from './templates/category'
import { IndexTemplate } from './templates/index'
import { MenuTemplate } from './templates/menu'
import { NotFoundTemplate } from './templates/not-found'
import { PageTemplate } from './templates/page'
import { ProductTemplate } from './templates/product'
import { SearchTemplate } from './templates/search'

/** Naseem: the storefront's design for the backend theme souqly-basic. Its shell, plus the pages and their sections. */
const naseem: ThemeModule = {
  ...shell,
  templates: { index: IndexTemplate, product: ProductTemplate, category: CategoryTemplate, search: SearchTemplate, page: PageTemplate, not_found: NotFoundTemplate },
  menu: MenuTemplate,
  sections,
}

export default naseem
