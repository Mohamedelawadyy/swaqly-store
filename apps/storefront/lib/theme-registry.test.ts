import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadTheme } from './theme-registry'

afterEach(() => vi.restoreAllMocks())

describe('loadTheme', { timeout: 30_000 }, () => {
  it('souqly-basic is Naseem', async () => {
    expect((await loadTheme('souqly-basic')).key).toBe('souqly-basic')
  })

  it('an unknown theme falls back to Naseem and is logged', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await loadTheme('nope')).key).toBe('souqly-basic')
    expect(error).toHaveBeenCalledWith('[storefront] unknown_theme', { key: 'nope' })
  })
})
