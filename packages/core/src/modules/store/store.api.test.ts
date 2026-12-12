import { describe, expect, it } from 'vitest'
import { API, ctx, http, ok, mockApi } from '../../../test/api'
import store from '../../../test/fixtures/store.demo.json'
import theme from '../../../test/fixtures/theme.demo.json'
import { getStore, getTheme } from './store.api'

const server = mockApi()

describe('store api', () => {
  it('getTheme unwraps the published theme', async () => {
    server.use(http.get(`${API}/storefront/theme`, () => ok(theme)))
    expect((await getTheme(ctx)).theme.key).toBe('souqly-basic')
  })

  it('getStore unwraps the public profile', async () => {
    server.use(http.get(`${API}/storefront/store`, () => ok(store)))
    expect((await getStore(ctx)).slug).toBe('demo')
  })
})
