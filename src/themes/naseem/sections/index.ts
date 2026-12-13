import type { SectionComponent } from '@/core'
import { AnnouncementBarV1 } from './announcement-bar.v1'
import { CategoryListV1 } from './category-list.v1'
import { FooterV1 } from './footer.v1'
import { HeaderV2 } from './header.v2'
import { HeroV1 } from './hero.v1'
import { NewsletterV1 } from './newsletter.v1'
import { ProductGridV1 } from './product-grid.v1'
import { ProductMainV1 } from './product-main.v1'

/** Every section Naseem draws, keyed "type@version" as the documents name them (manifest.json lists the same). */
export const sections: Record<string, SectionComponent> = {
  'announcementBar@1': AnnouncementBarV1,
  'header@2': HeaderV2,
  'footer@1': FooterV1,
  'hero@1': HeroV1,
  'categoryList@1': CategoryListV1,
  'productMain@1': ProductMainV1,
  'productGrid@1': ProductGridV1,
  'newsletter@1': NewsletterV1,
}
