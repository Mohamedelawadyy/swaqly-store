import { localizedHref, type Locale } from '@/core/shared/i18n'

export type Section = 'orders' | 'rewards' | 'reviews' | 'invite' | 'addresses' | 'profile'
export type AuthScreen = 'login' | 'register' | 'reset'
/** What the store has switched on (spec 2026-12-17 §4): the rest is not in the menu, and its address shows orders. */
export type Features = { invite: boolean; reviews: boolean }
/** Under reviews: the form for a product waiting for a review, or for one already written. */
export type ReviewTarget = { kind: 'write'; productId: string } | { kind: 'edit'; reviewId: string }

/** The menu, in order. */
export const SECTIONS: Section[] = ['orders', 'rewards', 'reviews', 'invite', 'addresses', 'profile']
const SCREENS: AuthScreen[] = ['login', 'register', 'reset']
const ALL: Features = { invite: true, reviews: true }

export const shown = (section: Section, features: Features) =>
  section === 'invite' ? features.invite : section === 'reviews' ? features.reviews : true

/**
 * What an /account address asks for (spec 2026-12-16 §4, 2026-12-17 §4): a section (orders is the home; anything unknown
 * or switched off is orders), or a sign-in screen (?signup=1 is sign up). A signed-out shopper on a section signs in
 * first, then lands there.
 */
export function sectionOf(
  path: string[],
  signup: boolean,
  features: Features = ALL,
): { auth: AuthScreen | null; section: Section; review: ReviewTarget | null } {
  const [first = '', second = '', third = ''] = path
  if (signup) return { auth: 'register', section: 'orders', review: null }
  if ((SCREENS as string[]).includes(first)) return { auth: first as AuthScreen, section: 'orders', review: null }
  const section = (SECTIONS as string[]).includes(first) && shown(first as Section, features) ? (first as Section) : 'orders'
  let review: ReviewTarget | null = null
  if (section === 'reviews' && third) {
    if (second === 'write') review = { kind: 'write', productId: third }
    if (second === 'edit') review = { kind: 'edit', reviewId: third }
  }
  return { auth: null, section, review }
}

export const sectionHref = (locale: Locale, to: Section | AuthScreen) => localizedHref(locale, to === 'orders' ? '/account' : `/account/${to}`)

export const reviewHref = (locale: Locale, to: ReviewTarget) =>
  localizedHref(locale, `/account/reviews/${to.kind}/${encodeURIComponent(to.kind === 'write' ? to.productId : to.reviewId)}`)

/** At least 8 characters, with letters and digits (the backend's rule). */
export const strongEnough = (password: string) => password.length >= 8 && /\p{L}/u.test(password) && /\d/.test(password)
