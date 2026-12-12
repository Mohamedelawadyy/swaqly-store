import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { verifySignature } from './revalidate'

const secret = 's'.repeat(40)
const body = JSON.stringify({ id: 'n1', event: 'theme_published', store_id: 'st', tags: ['store:st'], payload: {}, sent_at: 'x' })
const now = 1_800_000_000
const sign = (ts: number, b = body) => 'sha256=' + createHmac('sha256', secret).update(`${ts}\n${b}`).digest('hex')

describe('verifySignature', () => {
  it('accepts a correct signature', () => expect(verifySignature(secret, String(now), body, sign(now), now)).toBe('ok'))
  it('refuses a changed body', () => expect(verifySignature(secret, String(now), body.replace('n1', 'n2'), sign(now), now)).toBe('bad_signature'))
  it('refuses an old timestamp', () => expect(verifySignature(secret, String(now - 301), body, sign(now - 301), now)).toBe('stale'))
  it('refuses a future timestamp', () => expect(verifySignature(secret, String(now + 301), body, sign(now + 301), now)).toBe('stale'))
  it('refuses a header without sha256=', () => expect(verifySignature(secret, String(now), body, sign(now).slice(7), now)).toBe('malformed'))
  it('refuses a timestamp that is not a number', () => expect(verifySignature(secret, 'abc', body, sign(now), now)).toBe('malformed'))
  it('refuses a short signature without throwing', () => expect(verifySignature(secret, String(now), body, 'sha256=ab', now)).toBe('bad_signature'))
})
