import { localizedHref, type Locale } from '@/core/shared/i18n'

export type Section = 'orders' | 'addresses' | 'profile'
export type AuthScreen = 'login' | 'register' | 'reset'

const SECTIONS: Section[] = ['orders', 'addresses', 'profile']
const SCREENS: AuthScreen[] = ['login', 'register', 'reset']

/**
 * What an /account address asks for (spec 2026-12-16 §4): a section (orders is the home; anything unknown is orders),
 * or a sign-in screen (?signup=1 is sign up). A signed-out shopper on a section signs in first, then lands there.
 */
export function sectionOf(path: string[], signup: boolean): { auth: AuthScreen | null; section: Section } {
  const first = path[0] ?? ''
  if (signup) return { auth: 'register', section: 'orders' }
  if ((SCREENS as string[]).includes(first)) return { auth: first as AuthScreen, section: 'orders' }
  return { auth: null, section: (SECTIONS as string[]).includes(first) ? (first as Section) : 'orders' }
}

export const sectionHref = (locale: Locale, to: Section | AuthScreen) => localizedHref(locale, to === 'orders' ? '/account' : `/account/${to}`)

/** At least 8 characters, with letters and digits (the backend's rule). */
export const strongEnough = (password: string) => password.length >= 8 && /\p{L}/u.test(password) && /\d/.test(password)
