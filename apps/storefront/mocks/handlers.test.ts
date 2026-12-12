import { describe, expect, it } from 'vitest'
import { renderPath } from '@souqly/core/modules/pages'
import { getTheme } from '@souqly/core/modules/store'
import { server } from './server'
import { afterAll, beforeAll } from 'vitest'

beforeAll(() => server.listen())
afterAll(() => server.close())
const ctx = { apiUrl: 'https://any.test/api/v1', store: 'demo', locale: 'ar' as const }

describe('dev mocks', () => {
  it('answer the theme and the home page', async () => {
    expect((await getTheme(ctx)).theme.key).toBe('souqly-basic')
    expect((await renderPath(ctx, '/')).type).toBe('index')
  })
  it('any other path is not found', async () => {
    expect((await renderPath(ctx, '/x')).http_status).toBe(404)
  })
})
