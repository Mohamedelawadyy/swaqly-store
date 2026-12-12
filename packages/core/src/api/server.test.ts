import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import render from '../../test/fixtures/render-index.demo.json'
import theme from '../../test/fixtures/theme.demo.json'
import { ApiError } from './errors'
import type { RequestContext } from './request-context'
import { getTheme, renderPath, storefrontGet } from './server'

const API = 'https://api.test/api/v1'
const ctx: RequestContext = { apiUrl: API, store: 'demo', locale: 'ar', deviceId: 'device-0123456789abcdef' }
const ok = (data: unknown, status = 200) =>
  HttpResponse.json({ success: true, message: 'ok', data, errors: null, code: null }, { status })
const fail = (status: number, code: string) =>
  HttpResponse.json({ success: false, message: 'رسالة', data: null, errors: { field: ['bad'] }, code }, { status })

const server = setupServer()
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  server.resetHandlers()
  vi.restoreAllMocks()
})
afterAll(() => server.close())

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

  it('unwraps data', async () => {
    server.use(http.get(`${API}/storefront/theme`, () => ok(theme)))
    const result = await getTheme(ctx)
    expect(result.theme.key).toBe('souqly-basic')
  })

  it('render 404 returns the body', async () => {
    server.use(http.get(`${API}/storefront/render`, () => ok({ ...render, type: 'not_found', http_status: 404 }, 404)))
    const result = await renderPath(ctx, '/nope')
    expect(result.type).toBe('not_found')
    expect(result.http_status).toBe(404)
  })

  it('sends the path to render', async () => {
    let path: string | null = null
    server.use(
      http.get(`${API}/storefront/render`, ({ request }) => {
        path = new URL(request.url).searchParams.get('path')
        return ok(render)
      }),
    )
    await renderPath(ctx, '/products/x')
    expect(path).toBe('/products/x')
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

  it('preview disables cache', async () => {
    const spy = vi.spyOn(globalThis, 'fetch')
    let token: string | null = null
    server.use(
      http.get(`${API}/storefront/theme`, ({ request }) => {
        token = new URL(request.url).searchParams.get('preview_token')
        return ok(theme)
      }),
    )
    await getTheme({ ...ctx, previewToken: 'tok' })
    expect(token).toBe('tok')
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
