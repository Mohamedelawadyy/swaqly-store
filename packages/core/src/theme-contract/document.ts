import { z } from 'zod'

const blockSchema = z.object({
  id: z.string(),
  type: z.string().min(1),
  disabled: z.boolean().optional(),
  settings: z.record(z.string(), z.unknown()).default({}),
})

const sectionSchema = z.object({
  id: z.string(),
  type: z.string().min(1),
  version: z.number().int().positive(),
  disabled: z.boolean().optional(),
  locked: z.boolean().optional(),
  settings: z.record(z.string(), z.unknown()).default({}),
  blocks: z.array(blockSchema).default([]),
})

export type ThemeBlock = z.infer<typeof blockSchema>
export type ThemeSection = z.infer<typeof sectionSchema>

/** Reads a page-template document; a broken section is dropped and counted, never thrown. */
export function parseDocument(doc: unknown): { sections: ThemeSection[]; invalid: number } {
  const raw = (doc as { sections?: unknown } | null)?.sections
  if (!Array.isArray(raw)) return { sections: [], invalid: 0 }
  const sections: ThemeSection[] = []
  let invalid = 0
  for (const item of raw) {
    const parsed = sectionSchema.safeParse(item)
    if (parsed.success) sections.push(parsed.data)
    else invalid += 1
  }
  return { sections, invalid }
}
