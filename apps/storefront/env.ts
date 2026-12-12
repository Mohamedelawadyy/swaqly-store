import 'server-only'
import { z } from 'zod'

const schema = z.object({
  NEXT_PUBLIC_API_URL: z.url(),
  DEV_STORE: z.string().regex(/^[a-z0-9.-]+$/i).optional(),
  STOREFRONT_REVALIDATE_SECRET: z.string().min(32),
  EDITOR_ORIGIN: z.url().optional(),
  API_MOCKING: z.enum(['true', 'false']).default('false'),
})

function readEnv() {
  const result = schema.safeParse(process.env)
  if (result.success) return result.data
  const problems = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
  throw new Error(`Missing or invalid environment variables: ${problems}`)
}

export const env = readEnv()
