import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, vi } from 'vitest'
import type { RequestContext } from '../src/shared/http'

/** Test helpers for code that calls the backend: a fake API, its answers, and an MSW server per test file. */
export const API = 'https://api.test/api/v1'
export const ctx: RequestContext = { apiUrl: API, store: 'demo', locale: 'ar', deviceId: 'device-0123456789abcdef' }
export const ok = (data: unknown, status = 200) =>
  HttpResponse.json({ success: true, message: 'ok', data, errors: null, code: null }, { status })
export const fail = (status: number, code: string) =>
  HttpResponse.json({ success: false, message: 'رسالة', data: null, errors: { field: ['bad'] }, code }, { status })

export function mockApi() {
  const server = setupServer()
  beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
  afterEach(() => {
    server.resetHandlers()
    vi.restoreAllMocks()
  })
  afterAll(() => server.close())
  return server
}

export { http, HttpResponse }
