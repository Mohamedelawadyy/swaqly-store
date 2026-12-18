import { beforeEach, describe, expect, it, vi } from 'vitest'
import { http, HttpResponse, mockApi } from '@/core/test/api'
import { storeHandlers } from '@/core/modules/store/store.mocks'
import { pagesHandlers } from '@/core/modules/pages/pages.mocks'
import { MOCK_PREVIEW } from '@/core/mocks/preview'

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'https://api.test/api/v1'
  process.env.STOREFRONT_REVALIDATE_SECRET = 'test-secret-test-secret-test-secret-0001'
})
const requestHeaders = new Headers()
vi.mock('next/headers', () => ({ headers: async () => requestHeaders }))

const { loadPreviewRender, loadPreviewTheme, previewToken } = await import('./preview')

const server = mockApi()
beforeEach(() => server.use(...storeHandlers, ...pagesHandlers))

describe('previewToken', () => {
  it('reads the token the proxy forwarded, and only a usable one', async () => {
    requestHeaders.delete('x-souqly-preview')
    expect(await previewToken()).toBeNull()
    requestHeaders.set('x-souqly-preview', 'pv1.k')
    expect(await previewToken()).toBe('pv1.k')
    requestHeaders.set('x-souqly-preview', 'nope')
    expect(await previewToken()).toBeNull()
  })
})

describe('loadPreviewTheme', () => {
  it("a library theme's drafts", async () => {
    const answer = await loadPreviewTheme('demo', 'ar', MOCK_PREVIEW.theme)
    expect(answer).toMatchObject({ kind: 'ok', value: { preview: true, preview_kind: 'store_theme' } })
  })

  it('a catalogue version', async () => {
    const answer = await loadPreviewTheme('demo', 'ar', MOCK_PREVIEW.catalog)
    expect(answer).toMatchObject({
      kind: 'ok',
      value: { preview_kind: 'catalog_version', version: { version: '2.0.0' } },
    })
  })

  it('an expired token is invalid', async () => {
    expect(await loadPreviewTheme('demo', 'ar', MOCK_PREVIEW.expired)).toEqual({ kind: 'invalid' })
  })

  it('anything else is a failure, never a thrown error', async () => {
    expect(await loadPreviewTheme('down-shop.test', 'ar', MOCK_PREVIEW.theme)).toEqual({ kind: 'failed' })
    server.use(http.get('*/storefront/theme', () => HttpResponse.json({ nope: true }, { status: 500 })))
    expect(await loadPreviewTheme('demo', 'ar', MOCK_PREVIEW.theme)).toEqual({ kind: 'failed' })
  })
})

describe('loadPreviewRender', () => {
  it('the page as the preview shows it', async () => {
    const answer = await loadPreviewRender('demo', 'ar', '/', MOCK_PREVIEW.theme)
    expect(answer).toMatchObject({ kind: 'ok', value: { type: 'index', preview: true } })
  })

  it('a missing page is still a page (404 not_found)', async () => {
    const answer = await loadPreviewRender('demo', 'ar', '/nowhere', MOCK_PREVIEW.theme)
    expect(answer).toMatchObject({ kind: 'ok', value: { type: 'not_found', preview: true } })
  })

  it('an expired token is invalid', async () => {
    expect(await loadPreviewRender('demo', 'ar', '/', MOCK_PREVIEW.expired)).toEqual({ kind: 'invalid' })
  })

  it('sends the token as X-Preview-Token', async () => {
    let seen: string | null = null
    server.use(
      http.get('*/storefront/render', ({ request }) => {
        seen = request.headers.get('X-Preview-Token')
        return HttpResponse.error()
      }),
    )
    expect(await loadPreviewRender('demo', 'ar', '/', 'pv1.other')).toEqual({ kind: 'failed' })
    expect(seen).toBe('pv1.other')
  })
})
