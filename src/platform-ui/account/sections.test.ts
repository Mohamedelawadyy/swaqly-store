import { describe, expect, it } from 'vitest'
import { sectionHref, sectionOf } from './sections'

describe('sectionOf', () => {
  it('sections, with orders as the home', () => {
    expect(sectionOf([], false)).toEqual({ auth: null, section: 'orders' })
    expect(sectionOf(['orders'], false)).toEqual({ auth: null, section: 'orders' })
    expect(sectionOf(['addresses'], false)).toEqual({ auth: null, section: 'addresses' })
    expect(sectionOf(['profile'], false)).toEqual({ auth: null, section: 'profile' })
    expect(sectionOf(['nope', 'x'], false)).toEqual({ auth: null, section: 'orders' })
  })

  it('the sign-in screens', () => {
    expect(sectionOf(['login'], false)).toEqual({ auth: 'login', section: 'orders' })
    expect(sectionOf(['register'], false)).toEqual({ auth: 'register', section: 'orders' })
    expect(sectionOf(['reset'], false)).toEqual({ auth: 'reset', section: 'orders' })
    expect(sectionOf([], true)).toEqual({ auth: 'register', section: 'orders' })
  })

  it('addresses', () => {
    expect(sectionHref('ar', 'orders')).toBe('/account')
    expect(sectionHref('en', 'addresses')).toBe('/en/account/addresses')
    expect(sectionHref('ar', 'login')).toBe('/account/login')
  })
})
