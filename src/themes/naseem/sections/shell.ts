import type { SectionComponent } from '@/core'
import { AnnouncementBarV1 } from './announcement-bar.v1'
import { FooterV1 } from './footer.v1'
import { HeaderV2 } from './header.v2'

/**
 * The header and footer groups' sections (manifest.json allows only these there). The layout draws from this list
 * alone, so the page sections' islands (add to cart, filters…) are not loaded by every page.
 */
export const shellSections: Record<string, SectionComponent> = {
  'announcementBar@1': AnnouncementBarV1,
  'header@2': HeaderV2,
  'footer@1': FooterV1,
}
