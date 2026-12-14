import { describe, expect, it } from 'vitest'
import { PLATFORM_TOKEN_NAMES } from './platform-tokens'

describe('PLATFORM_TOKEN_NAMES', () => {
  it('is the fixed set every theme fills for platform pages', () => {
    expect([...PLATFORM_TOKEN_NAMES]).toEqual([
      '--plt-bg',
      '--plt-surface',
      '--plt-text',
      '--plt-muted',
      '--plt-line',
      '--plt-primary',
      '--plt-primary-2',
      '--plt-on-primary',
      '--plt-danger',
      '--plt-radius',
      '--plt-font',
    ])
  })
})
