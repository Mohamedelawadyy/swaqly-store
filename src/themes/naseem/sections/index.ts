import type { SectionComponent } from '@/core'
import { CategoryListV1 } from './category-list.v1'
import { HeroV1 } from './hero.v1'
import { NewsletterV1 } from './newsletter.v1'
import { ProductGridV1 } from './product-grid.v1'
import { ProductMainV1 } from './product-main.v1'
import { shellSections } from './shell'

/** Every section Naseem draws, keyed "type@version" as the documents name them (manifest.json lists the same). */
export const sections: Record<string, SectionComponent> = {
  ...shellSections,
  'hero@1': HeroV1,
  'categoryList@1': CategoryListV1,
  'productMain@1': ProductMainV1,
  'productGrid@1': ProductGridV1,
  'newsletter@1': NewsletterV1,
}
