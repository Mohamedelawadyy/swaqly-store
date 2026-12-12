import { revalidateTag } from 'next/cache'
import { env } from '@/env'
import { verifySignature } from '@/lib/revalidate'

const MAX_TAG = 256
/** A notification is a few tags; anything bigger is not one, and is not read whole into memory. */
const MAX_BODY = 64 * 1024

/** The backend's signed cache-refresh notification (spec §10.2): clear every cached answer it names. */
export async function POST(request: Request) {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY) return tooLarge()
  const raw = await readCapped(request)
  if (raw === null) return tooLarge()
  const check = verifySignature(
    env.STOREFRONT_REVALIDATE_SECRET,
    request.headers.get('x-souqly-timestamp') ?? '',
    raw,
    request.headers.get('x-souqly-signature') ?? '',
    Math.floor(Date.now() / 1000),
  )
  if (check !== 'ok') return Response.json({ ok: false, reason: check }, { status: 401 })

  let tags: unknown
  try {
    tags = (JSON.parse(raw) as { tags?: unknown }).tags
  } catch {
    return Response.json({ ok: false, reason: 'invalid_json' }, { status: 400 })
  }
  const valid = (Array.isArray(tags) ? tags : []).filter((t): t is string => typeof t === 'string' && t.length > 0 && t.length <= MAX_TAG)
  // expire 0: the next visitor gets fresh content, never a stale price.
  for (const tag of valid) revalidateTag(tag, { expire: 0 })
  return Response.json({ ok: true, cleared: valid.length })
}

function tooLarge() {
  return Response.json({ ok: false, reason: 'too_large' }, { status: 413 })
}

/** The body as text, or null once it passes MAX_BODY bytes (a missing or false content-length is not trusted). */
async function readCapped(request: Request): Promise<string | null> {
  if (!request.body) return ''
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > MAX_BODY) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  return new TextDecoder().decode(Buffer.concat(chunks))
}
