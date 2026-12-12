import { ApiError } from '@souqly/core'
import { describe, expect, it } from 'vitest'
import { storeProblem } from './store-errors'

/** What reaches a component after a 'use cache' function threw an ApiError: same fields, not the same class. */
const crossed = (status: number, code: string) => Object.assign(new Error(code), { name: 'ApiError', status, code, errors: null })

describe('storeProblem', () => {
  it('an unknown store', () => expect(storeProblem(new ApiError(404, 'store_not_found', 'x'))).toBe('store_not_found'))
  it('an unknown store, after crossing the cache boundary', () => expect(storeProblem(crossed(404, 'store_not_found'))).toBe('store_not_found'))
  it.each([
    [503, 'store_unavailable'],
    [403, 'store_suspended'],
    [410, 'store_closed'],
    [0, 'network'],
    [502, 'http_error'],
  ])('%i %s is "unavailable"', (status, code) => expect(storeProblem(crossed(status, code))).toBe('unavailable'))
  it('rethrows anything else', () => {
    const bug = new TypeError('boom')
    expect(() => storeProblem(bug)).toThrow(bug)
    expect(() => storeProblem(crossed(422, 'validation'))).toThrow()
  })
})
