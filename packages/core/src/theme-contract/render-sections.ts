import { parseDocument, type ThemeSection } from './document'
import type { SectionComponent, ThemeModule } from './module'

export type SectionLog = (event: 'unsupported_section' | 'invalid_sections', meta: Record<string, unknown>) => void

const defaultLog: SectionLog = (event, meta) => console.error(`[storefront] ${event}`, meta)

/** The sections a theme will draw for a document, in order: disabled, broken and unsupported ones left out. */
export function resolveSections(
  mod: Pick<ThemeModule, 'key' | 'sections'>,
  doc: unknown,
  log: SectionLog = defaultLog,
): Array<{ section: ThemeSection; Component: SectionComponent }> {
  const { sections, invalid } = parseDocument(doc)
  if (invalid > 0) log('invalid_sections', { theme: mod.key, count: invalid })
  const out: Array<{ section: ThemeSection; Component: SectionComponent }> = []
  for (const section of sections) {
    if (section.disabled) continue
    const Component = mod.sections[`${section.type}@${section.version}`]
    if (!Component) {
      log('unsupported_section', { theme: mod.key, type: section.type, version: section.version })
      continue
    }
    out.push({ section, Component })
  }
  return out
}
