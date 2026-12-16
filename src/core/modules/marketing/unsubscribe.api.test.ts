import { describe, expect, it } from 'vitest'
import { ctx, mockApi } from '@/core/test/api'
import { marketingHandlers, MOCK_SUBSCRIBED_TOKEN, MOCK_UNSUBSCRIBED_TOKEN } from './marketing.mocks'
import { stopMarketing, unsubscribeState } from './unsubscribe.api'

const server = mockApi()

describe('unsubscribe', () => {
  it('reading the state changes nothing; stopping turns marketing off', async () => {
    server.use(...marketingHandlers)
    expect(await unsubscribeState(ctx, MOCK_SUBSCRIBED_TOKEN)).toMatchObject({ ok: true, data: { marketing_consent: true } })
    expect(await unsubscribeState(ctx, MOCK_SUBSCRIBED_TOKEN)).toMatchObject({ ok: true, data: { marketing_consent: true } })
    const stopped = await stopMarketing(ctx, MOCK_SUBSCRIBED_TOKEN)
    expect(stopped).toMatchObject({ ok: true, data: { marketing_consent: false, marketing_consent_changed_at: expect.any(String) } })
  })

  it('already off, and a wrong link', async () => {
    server.use(...marketingHandlers)
    expect(await unsubscribeState(ctx, MOCK_UNSUBSCRIBED_TOKEN)).toMatchObject({ ok: true, data: { marketing_consent: false } })
    expect(await unsubscribeState(ctx, 'nope')).toMatchObject({ ok: false, status: 404, code: 'unsubscribe_link_invalid' })
    expect(await stopMarketing(ctx, 'nope')).toMatchObject({ ok: false, status: 404 })
  })
})
