import { describe, expect, it } from 'vitest'
import { API, ctx, http, ok, mockApi } from '../../../test/api'
import render from '../../../test/fixtures/render-index.demo.json'
import { renderPath } from './pages.api'

const server = mockApi()

describe('renderPath', () => {
  it('a 404 answer is still a page: its body comes back', async () => {
    server.use(http.get(`${API}/storefront/render`, () => ok({ ...render, type: 'not_found', http_status: 404 }, 404)))
    const result = await renderPath(ctx, '/nope')
    expect(result.type).toBe('not_found')
    expect(result.http_status).toBe(404)
  })

  it('sends the path', async () => {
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
})
