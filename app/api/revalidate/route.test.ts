import { createHmac } from 'node:crypto'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const revalidateTag = vi.fn()
vi.mock('next/cache', () => ({ revalidateTag }))
vi.mock('@/env', () => ({ env: { STOREFRONT_REVALIDATE_SECRET: 's'.repeat(40) } }))

const { POST } = await import('./route')

const secret = 's'.repeat(40)
const request = (body: string, { ts = Math.floor(Date.now() / 1000), signature }: { ts?: number; signature?: string } = {}) =>
  new Request('http://localhost/api/revalidate', {
    method: 'POST',
    body,
    headers: {
      'X-Souqly-Timestamp': String(ts),
      'X-Souqly-Signature': signature ?? 'sha256=' + createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex'),
    },
  })

beforeEach(() => revalidateTag.mockClear())

describe('POST /api/revalidate', () => {
  it('clears every tag of a signed notification', async () => {
    const body = JSON.stringify({ id: 'n', event: 'product_updated', store_id: 's', tags: ['store:s', 'product:p'], payload: {}, sent_at: 'x' })
    const res = await POST(request(body))
    expect(res.status).toBe(200)
    expect(revalidateTag).toHaveBeenCalledTimes(2)
    expect(revalidateTag).toHaveBeenCalledWith('store:s', { expire: 0 })
    expect(revalidateTag).toHaveBeenCalledWith('product:p', { expire: 0 })
  })

  it('a bad signature clears nothing', async () => {
    const res = await POST(request('{"tags":["store:s"]}', { signature: 'sha256=' + '0'.repeat(64) }))
    expect(res.status).toBe(401)
    expect(revalidateTag).not.toHaveBeenCalled()
  })

  it('a signed body that is not JSON is a bad request', async () => {
    const res = await POST(request('not json'))
    expect(res.status).toBe(400)
    expect(revalidateTag).not.toHaveBeenCalled()
  })

  it('tags that are not strings are ignored', async () => {
    const res = await POST(request(JSON.stringify({ tags: ['store:s', 5, '', 'x'.repeat(300)] })))
    expect(res.status).toBe(200)
    expect(revalidateTag).toHaveBeenCalledTimes(1)
  })

  it('a body over 64 KB is refused before anything is read into a tag', async () => {
    const body = JSON.stringify({ tags: ['store:s'], pad: 'x'.repeat(70 * 1024) })
    const res = await POST(request(body))
    expect(res.status).toBe(413)
    expect(revalidateTag).not.toHaveBeenCalled()
  })
})
