import { describe, expect, it } from 'vitest'
import { reviewHref, sectionHref, sectionOf } from './sections'

describe('sectionOf', () => {
  it('sections, with orders as the home', () => {
    expect(sectionOf([], false)).toEqual({ auth: null, section: 'orders', review: null })
    expect(sectionOf(['orders'], false)).toEqual({ auth: null, section: 'orders', review: null })
    expect(sectionOf(['addresses'], false)).toEqual({ auth: null, section: 'addresses', review: null })
    expect(sectionOf(['profile'], false)).toEqual({ auth: null, section: 'profile', review: null })
    expect(sectionOf(['nope', 'x'], false)).toEqual({ auth: null, section: 'orders', review: null })
  })

  it('the sign-in screens', () => {
    expect(sectionOf(['login'], false)).toEqual({ auth: 'login', section: 'orders', review: null })
    expect(sectionOf(['register'], false)).toEqual({ auth: 'register', section: 'orders', review: null })
    expect(sectionOf(['reset'], false)).toEqual({ auth: 'reset', section: 'orders', review: null })
    expect(sectionOf([], true)).toEqual({ auth: 'register', section: 'orders', review: null })
  })

  it('round two: rewards, reviews with the form, invite; a section the store switched off is orders', () => {
    const all = { invite: true, reviews: true }
    expect(sectionOf(['rewards'], false, all)).toMatchObject({ section: 'rewards', review: null })
    expect(sectionOf(['invite'], false, all)).toMatchObject({ section: 'invite' })
    expect(sectionOf(['reviews'], false, all)).toMatchObject({ section: 'reviews', review: null })
    expect(sectionOf(['reviews', 'write', 'p-1'], false, all)).toMatchObject({ section: 'reviews', review: { kind: 'write', productId: 'p-1' } })
    expect(sectionOf(['reviews', 'edit', 'r-1'], false, all)).toMatchObject({ section: 'reviews', review: { kind: 'edit', reviewId: 'r-1' } })
    expect(sectionOf(['reviews', 'write'], false, all)).toMatchObject({ section: 'reviews', review: null })
    const off = { invite: false, reviews: false }
    expect(sectionOf(['invite'], false, off)).toMatchObject({ section: 'orders' })
    expect(sectionOf(['reviews', 'write', 'p-1'], false, off)).toMatchObject({ section: 'orders', review: null })
    expect(sectionOf(['rewards'], false, off)).toMatchObject({ section: 'rewards' })
    expect(reviewHref('ar', { kind: 'write', productId: 'p 1' })).toBe('/account/reviews/write/p%201')
    expect(reviewHref('en', { kind: 'edit', reviewId: 'r-1' })).toBe('/en/account/reviews/edit/r-1')
  })

  it('addresses', () => {
    expect(sectionHref('ar', 'orders')).toBe('/account')
    expect(sectionHref('en', 'addresses')).toBe('/en/account/addresses')
    expect(sectionHref('ar', 'login')).toBe('/account/login')
  })
})
