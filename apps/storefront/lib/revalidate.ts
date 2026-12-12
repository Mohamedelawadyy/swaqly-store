import { createHmac, timingSafeEqual } from 'node:crypto'

const WINDOW_SECONDS = 300

export type SignatureCheck = 'ok' | 'bad_signature' | 'stale' | 'malformed'

/**
 * The backend signs `"{timestamp}.{body}"` (backend README §20.6) with HMAC-SHA256 and the shared secret, and sends
 * `X-Souqly-Signature: sha256=<hex>` with `X-Souqly-Timestamp` (Unix seconds). Old or future timestamps are refused.
 */
export function verifySignature(secret: string, timestamp: string, rawBody: string, header: string, nowSec: number): SignatureCheck {
  if (!/^\d{1,12}$/.test(timestamp) || !header.startsWith('sha256=')) return 'malformed'
  if (Math.abs(nowSec - Number(timestamp)) > WINDOW_SECONDS) return 'stale'
  const expected = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest()
  const given = Buffer.from(header.slice('sha256='.length), 'hex')
  if (given.length !== expected.length) return 'bad_signature'
  return timingSafeEqual(given, expected) ? 'ok' : 'bad_signature'
}
