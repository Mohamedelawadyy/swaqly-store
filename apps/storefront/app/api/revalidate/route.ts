import { revalidateTag } from 'next/cache'
import { env } from '../../../env'
import { verifySignature } from '../../../lib/revalidate'

const MAX_TAG = 256

/** The backend's signed cache-refresh notification (spec §10.2): clear every cached answer it names. */
export async function POST(request: Request) {
  const raw = await request.text()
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
