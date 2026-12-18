import { describe, expect, it, vi } from 'vitest'
import type { StorefrontTheme } from '../../contract'
import { API, ctx, fail, http, HttpResponse, ok, mockApi } from '@/core/test/api'
import theme from '@/core/test/fixtures/theme.demo.json'
import { storefrontGet } from './client'
import { ApiError } from './errors'
import type { RequestContext } from './request-context'

const server = mockApi()
const getTheme = (c: RequestContext) => storefrontGet<StorefrontTheme>(c, '/storefront/theme').then((r) => r.data)

describe('storefrontGet', () => {
  it('sends store, language and device headers', async () => {
    let seen: Headers | undefined
    server.use(
      http.get(`${API}/storefront/theme`, ({ request }) => {
        seen = request.headers
        return ok(theme)
      }),
    )
    await getTheme({ ...ctx, locale: 'en' })
    expect(seen?.get('x-store')).toBe('demo')
    expect(seen?.get('accept-language')).toBe('en')
    expect(seen?.get('x-device-id')).toBe('device-0123456789abcdef')
    expect(seen?.get('accept')).toBe('application/json')
  })

  it('maps errors', async () => {
    server.use(http.get(`${API}/storefront/theme`, () => fail(404, 'theme_not_available')))
    const error = await getTheme(ctx).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 404, code: 'theme_not_available', message: 'رسالة', errors: { field: ['bad'] } })
  })

  it('network failure', async () => {
    server.use(http.get(`${API}/storefront/theme`, () => HttpResponse.error()))
    const error = await getTheme(ctx).catch((e: unknown) => e)
    expect(error).toMatchObject({ status: 0, code: 'network' })
  })

  it('a preview sends its token as X-Preview-Token, not in the address, and is never cached', async () => {
    const spy = vi.spyOn(globalThis, 'fetch')
    let header: string | null = null
    let query: string | null = 'unset'
    server.use(
      http.get(`${API}/storefront/theme`, ({ request }) => {
        header = request.headers.get('X-Preview-Token')
        query = new URL(request.url).searchParams.get('preview_token')
        return ok(theme)
      }),
    )
    await getTheme({ ...ctx, previewToken: 'tok' })
    expect(header).toBe('tok')
    expect(query).toBeNull()
    expect(spy.mock.calls[0]?.[1]).toMatchObject({ cache: 'no-store' })
  })

  it("leaves caching to the caller's 'use cache' by default (no stale fetch-cache copy outliving revalidateTag)", async () => {
    const spy = vi.spyOn(globalThis, 'fetch')
    server.use(http.get(`${API}/storefront/theme`, () => ok(theme)))
    await getTheme(ctx)
    const init = spy.mock.calls[0]?.[1] as RequestInit & { next?: unknown }
    expect(init.next).toBeUndefined()
    expect(init.cache).toBeUndefined()
  })

  it('tags cached answers', async () => {
    const spy = vi.spyOn(globalThis, 'fetch')
    server.use(http.get(`${API}/storefront/theme`, () => ok(theme)))
    await storefrontGet(ctx, '/storefront/theme', undefined, { tags: ['a'], revalidate: 60 })
    expect(spy.mock.calls[0]?.[1]).toMatchObject({ next: { tags: ['a'], revalidate: 60 } })
  })
})
