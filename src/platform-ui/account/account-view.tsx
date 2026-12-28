'use client'

import { storageScope } from '@/core/shared/storage'
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import type { Account, CustomerSession } from '@/core/contract/curated'
import { getMe, logout } from '@/core/modules/account/account.api'
import { clearSession, readSession, saveSession, subscribeSession, updateSessionCustomer } from '@/core/modules/account/session.store'
import { localizedHref, type Locale } from '@/core/shared/i18n'
import { ResetPassword, SignIn, SignUp } from './auth-forms'
import { AddressesSection } from './addresses-section'
import type { AccountCopy } from './copy'
import { OrdersSection } from './orders-section'
import { ProfileSection } from './profile-section'
import { InviteSection } from './invite-section'
import { SECTIONS, sectionHref, sectionOf, shown, type AuthScreen, type Features, type Section } from './sections'

// The larger sections load when opened, to keep /account light (spec 2026-12-17 §11).
const RewardsSection = lazy(() => import('./rewards-section').then((m) => ({ default: m.RewardsSection })))
const ReviewsSection = lazy(() => import('./reviews-section').then((m) => ({ default: m.ReviewsSection })))
const ReviewForm = lazy(() => import('./review-form').then((m) => ({ default: m.ReviewForm })))

/*
 * The shopper's account (spec 2026-12-16): signed out, the sign-in screens; signed in, the sections with their menu.
 * The session is read from this browser after hydration; the server is asked once who it belongs to, and any 401
 * (here or in a section) signs out with a note.
 */

type Props = {
  apiUrl: string
  store: string
  locale: Locale
  deviceId: string | null
  country: string
  /** The address after /account, split on "/". */
  path: string[]
  /** ?signup=1 (the newsletter's button): open sign up. */
  signup: boolean
  /** ?next=checkout (the checkout's sign-in link): back there once signed in. */
  next?: 'checkout' | null
  /** What the store has switched on (from store.loyalty and store.reviews). */
  features?: Features
  copy: AccountCopy
  /** Leaves the page; tests pass their own. */
  navigate?: (url: string) => void
  /** store.order_protection.bot_check is on: sign up and reset send the form's token with the code request. */
  botCheck?: boolean
}

const leave = (url: string) => location.assign(url)
const ALL: Features = { invite: true, reviews: true }

export function AccountView({ apiUrl, store, locale, deviceId, country, path, signup, next = null, features = ALL, copy, navigate = leave, botCheck = false }: Props) {
  const route = useMemo(() => sectionOf(path, signup, features), [path, signup, features])
  /** undefined until this browser's storage is read. */
  const [session, setSession] = useState<CustomerSession | null | undefined>(undefined)
  const [screen, setScreen] = useState<AuthScreen>(route.auth ?? 'login')
  const [notice, setNotice] = useState<string | null>(null)
  const ctx = useMemo(() => ({ apiUrl, store, locale, deviceId: deviceId ?? undefined }), [apiUrl, store, locale, deviceId])
  const token = session?.token ?? null

  useEffect(() => {
    const host = storageScope(window)
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- the browser's storage is only readable after hydration */
    setSession(readSession(window, host))
    return subscribeSession(window, host, () => setSession(readSession(window, host)))
  }, [])

  const expire = useCallback(() => {
    clearSession(window, storageScope(window))
    setSession(null)
    setScreen('login')
    setNotice(copy.expired)
  }, [copy])

  // Whose session is it now? A revoked one (password changed elsewhere) is 401.
  useEffect(() => {
    if (!token) return
    let live = true
    void getMe(ctx, token).then((result) => {
      if (!live) return
      if (result.ok) {
        updateSessionCustomer(window, storageScope(window), result.data)
        setSession(readSession(window, storageScope(window)))
      } else if (result.status === 401) expire()
    })
    return () => {
      live = false
    }
  }, [ctx, token, expire])

  // The profile was saved: the greeting and the stored session follow.
  const customerChanged = useCallback((customer: Account) => {
    updateSessionCustomer(window, storageScope(window), customer)
    setSession(readSession(window, storageScope(window)))
  }, [])

  const show = (next: Section | AuthScreen) => window.history.replaceState(window.history.state, '', sectionHref(locale, next))

  const signedIn = (fresh: CustomerSession) => {
    saveSession(window, storageScope(window), fresh)
    if (next === 'checkout') {
      navigate(localizedHref(locale, '/checkout'))
      return
    }
    setNotice(null)
    setSession(fresh)
    show(route.section)
  }

  const goTo = (next: AuthScreen) => {
    setNotice(null)
    setScreen(next)
    show(next)
  }

  const signOut = () => {
    const old = token
    clearSession(window, storageScope(window))
    setSession(null)
    setScreen('login')
    show('login')
    // Best effort: the session is gone from this browser either way.
    if (old) void logout(ctx, old)
  }

  if (session === undefined) {
    return (
      <p className="plt-cart__loading" role="status" data-plt-waiting="">
        {copy.loading}
      </p>
    )
  }

  if (session === null) {
    const props = { ctx, copy, country, botCheck, onSignedIn: signedIn, onScreen: goTo }
    return (
      <div className="plt-page plt-lookup plt-account">
        {notice ? (
          <p className="plt-account__notice" role="status">
            {notice}
          </p>
        ) : null}
        {screen === 'register' ? <SignUp {...props} /> : screen === 'reset' ? <ResetPassword {...props} /> : <SignIn {...props} />}
      </div>
    )
  }

  const section = route.section
  const names: Record<Section, string> = {
    orders: copy.orders,
    rewards: copy.rewards,
    reviews: copy.reviews,
    invite: copy.invite,
    addresses: copy.addresses,
    profile: copy.profile,
  }
  const title = route.review ? (route.review.kind === 'write' ? copy.writeReview : copy.editReview) : names[section]
  const props = { ctx, token: session.token, locale, copy, country, onExpired: expire, onCustomer: customerChanged }

  return (
    <div className="plt-page plt-account">
      <p className="plt-account__hello">{copy.hello.replace('{name}', session.customer.name)}</p>
      <div className="plt-account__layout">
        <nav aria-label={copy.nav} className="plt-account__nav">
          <ul>
            {SECTIONS.filter((s) => shown(s, features)).map((s) => (
              <li key={s}>
                <a href={sectionHref(locale, s)} aria-current={s === section ? 'page' : undefined}>
                  {names[s]}
                </a>
              </li>
            ))}
            <li>
              <button type="button" className="plt-link" onClick={signOut}>
                {copy.signOut}
              </button>
            </li>
          </ul>
        </nav>
        <div className="plt-account__main">
          <h1 className="plt-cart__title">{title}</h1>
          <Suspense
            fallback={
              <p className="plt-note" role="status">
                {copy.loading}
              </p>
            }
          >
            {section === 'orders' ? (
              <OrdersSection {...props} />
            ) : section === 'rewards' ? (
              <RewardsSection {...props} />
            ) : section === 'reviews' ? (
              route.review ? (
                <ReviewForm ctx={ctx} identity={{ kind: 'account', token: session.token }} locale={locale} copy={copy} onExpired={expire} target={route.review} />
              ) : (
                <ReviewsSection {...props} />
              )
            ) : section === 'invite' ? (
              <InviteSection {...props} />
            ) : section === 'addresses' ? (
              <AddressesSection {...props} />
            ) : (
              <ProfileSection {...props} />
            )}
          </Suspense>
        </div>
      </div>
    </div>
  )
}
