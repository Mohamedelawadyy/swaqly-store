'use client'

import { storageScope } from '@/core/shared/storage'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CartLine } from '@/core/contract'
import type {
  CustomerAddress,
  CustomerSession,
  CustomField,
  PhoneProof,
  PlaceOrderInput,
  ShippingRegions,
} from '@/core/contract/curated'
import type { CheckoutFormLive } from '@/core/contract/live-extensions'
import { clearSession, listAddresses, logout, readSession, subscribeSession } from '@/core/modules/account'
import {
  clearCoupon,
  lineKey,
  readCart,
  readCoupon,
  removeLines,
  saveCoupon,
  setLineQuantity,
  subscribeCart,
} from '@/core/modules/cart'
import {
  attemptKey,
  clearDraft,
  clearPhoneProof,
  fetchQuote,
  fetchRegions,
  fingerprint,
  forgetAttempt,
  normalizePhone,
  placeOrder,
  priceCart,
  readDraft,
  readPhoneProof,
  rememberOrder,
  saveDraft,
  savePhoneProof,
  type PricedCart,
} from '@/core/modules/checkout'
import { appointmentNote, bookingDays, type BookingDay } from '@/core/modules/booking'
import { localizedHref, type Locale } from '@/core/shared/i18n'
import { formatMoney } from '@/core/shared/money'
import { BookingPicker, HOURS_ID } from './booking-picker'
import type { CheckoutCopy } from './copy'
import { dialCode, Field, fieldDomId } from './field'
import { forgetFriendCode } from './friend-cookie'
import { buildForm, missingRequired, toOrderBody, type FieldId, type FormField, type FormValues } from './form-model'
import { OtpDialog } from './otp-dialog'
import { nextStep } from './submit'
import { Summary } from './summary'

/*
 * The checkout (spec 2026-12-15 §7): the form the store asks for, the cart priced by the backend's quote (with the
 * region once picked), cash on delivery. What is typed is kept in this tab's draft. Every amount comes from the quote.
 */

const DRAFT_MS = 300

export type CheckoutShop = {
  name: string
  country: string
  acceptingOrders: boolean
  holiday: { stopOrders: boolean; until: string | null; message: string | null }
  whatsapp: string | null
  consentText: string | null
  checkoutForm: CheckoutFormLive | null
  checkoutFields: CustomField[]
  /** The store's coupons capability (GET /storefront/store): off = no coupon box, and a saved code is not sent. */
  coupons: boolean
}

type Props = {
  apiUrl: string
  store: string
  locale: Locale
  deviceId: string | null
  copy: CheckoutCopy
  shop: CheckoutShop
  /** The friend's code from the souqly_ref cookie (a ?ref= link), read by the page; null without one. */
  referral?: string | null
  /** Where to go once the order is placed; replaces this page in the history. Tests pass their own. */
  navigate?: (url: string) => void
  /**
   * /book in a services store (spec 2026-12-22 services booking): the one line from the address instead of the cart
   * (null: no service given), where «back» goes, and the store's time zone for the days and hours.
   */
  booking?: Booking
}

export type Booking = { line: CartLine | null; backHref: string; timeZone: string | null }

/** Room kept in the 1000-character notes for the appointment line (about 55 characters). */
const NOTE_ROOM = 80
const NOTES_MAX = 1000

/** Booking leaves the cart's draft note where it is: the rest of the draft is shared. */
function withoutNotes(values: Record<string, string | boolean>): Record<string, string | boolean> {
  const { customer_notes: _notes, ...rest } = values
  return rest
}

type Alert = { text: string; whatsapp: boolean; signIn?: boolean }

const PARTS = ['city', 'area', 'street', 'building', 'notes'] as const

/** A saved address's governorate counts only in a zones store that ships there. */
const usableRegion = (address: CustomerAddress | null, regions: ShippingRegions | null): string | null =>
  address &&
  regions?.mode === 'zones' &&
  regions.regions.some((r) => r.code === address.region && r.served !== 'not_served')
    ? address.region
    : null

const goTo = (url: string) => location.replace(url)

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''))

const SECTIONS: { key: FormField['section']; title: keyof CheckoutCopy }[] = [
  { key: 'contact', title: 'contact' },
  { key: 'address', title: 'address' },
  { key: 'extra', title: 'extra' },
]

export function CheckoutView({
  apiUrl,
  store,
  locale,
  deviceId,
  copy,
  shop,
  referral = null,
  navigate = goTo,
  booking,
}: Props) {
  /* Booking: the lines never come from, or go to, the cart. Kept in a ref so the callbacks below read it. */
  const fixed = useRef<CartLine[] | null>(booking ? (booking.line ? [booking.line] : []) : null)
  const linesNow = useCallback(() => fixed.current ?? readCart(window, storageScope(window)), [])
  const [days, setDays] = useState<BookingDay[]>([])
  const [day, setDay] = useState<string | null>(null)
  const [hour, setHour] = useState<number | null>(null)
  const [slotError, setSlotError] = useState<string | null>(null)
  /** The draft to keep: in booking, the stored customer_notes stays as the checkout left it. */
  const draftOf = useCallback((next: Record<string, string | boolean>) => {
    if (!fixed.current) return next
    const stored = readDraft(window, storageScope(window))?.customer_notes
    return stored === undefined ? withoutNotes(next) : { ...withoutNotes(next), customer_notes: stored }
  }, [])
  /** The draft to show: in booking, without the cart's note. */
  const draftRead = useCallback(() => {
    const stored = readDraft(window, storageScope(window)) ?? {}
    return fixed.current ? withoutNotes(stored) : stored
  }, [])
  /** The store's time zone for the days, read once like the cart. */
  const zone = useRef(booking ? { timeZone: booking.timeZone } : null)
  const [lines, setLines] = useState<CartLine[] | null>(null)
  const [priced, setPriced] = useState<PricedCart | null>(null)
  const [busy, setBusy] = useState(false)
  const [regions, setRegions] = useState<ShippingRegions | null>(null)
  const [regionsReady, setRegionsReady] = useState(false)
  const [values, setValues] = useState<FormValues>({})
  const [errors, setErrors] = useState<Partial<Record<FieldId, string>>>({})
  const [couponInput, setCouponInput] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null)
  const [couponError, setCouponError] = useState<string | null>(null)
  /** A code saved earlier: left in the browser while the store's coupons are off, but never shown or sent. */
  /* A booking keeps its code in memory: the saved one is the cart's (spec: never read, changed). */
  const savedCoupon = useCallback(
    () => (shop.coupons && !fixed.current ? readCoupon(window, storageScope(window)) : null),
    [shop.coupons],
  )
  const keepCoupon = useCallback((code: string | null) => {
    if (fixed.current) return
    if (code) saveCoupon(window, storageScope(window), code)
    else clearCoupon(window, storageScope(window))
  }, [])
  const [announce, setAnnounce] = useState('')
  const [placing, setPlacing] = useState(false)
  const [alert, setAlert] = useState<Alert | null>(null)
  const [verifyPhone, setVerifyPhone] = useState<string | null>(null)
  /** The signed-in shopper (spec 2026-12-16 §10); null for a guest. */
  const [session, setSession] = useState<CustomerSession | null>(null)
  const [book, setBook] = useState<CustomerAddress[] | null>(null)
  const [picked, setPicked] = useState('')
  /** Why the friend's code went (refused, a coupon took its place); null while it stands or there was none. */
  const [friendNote, setFriendNote] = useState<string | null>(null)
  const [useCredit, setUseCredit] = useState(false)

  /** Set at once on submit (state lags a render): a second click while an order is on its way does nothing. */
  const inFlight = useRef(false)
  const pending = useRef<PlaceOrderInput | null>(null)
  const proofInMemory = useRef<{ phones: string[]; token: string } | null>(null)
  const trap = useRef<HTMLInputElement>(null)
  const alertRef = useRef<HTMLDivElement>(null)
  const requestId = useRef(0)
  const ownWrite = useRef(false)
  const region = useRef<string | null>(null)
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const draftHadAddress = useRef(false)
  const autoPicked = useRef(false)
  /* Read by price() when it runs, so a reprice always carries the latest of these. */
  const friendRef = useRef<string | null>(referral)
  const creditRef = useRef(false)
  const tokenRef = useRef<string | null>(null)

  const closed = !shop.acceptingOrders || shop.holiday.stopOrders
  const ctx = useMemo(
    () => ({ apiUrl, store, locale, deviceId: deviceId ?? undefined }),
    [apiUrl, store, locale, deviceId],
  )
  const host = () => storageScope(window)

  const own = <T,>(write: () => T): T => {
    ownWrite.current = true
    try {
      return write()
    } finally {
      ownWrite.current = false
    }
  }

  const price = useCallback(
    async (current: CartLine[], coupon: string | null, opts: { couponJustTried?: boolean } = {}) => {
      const id = ++requestId.current
      setBusy(true)
      const picked = region.current
      const token = tokenRef.current
      const credit = creditRef.current && !!token
      let ended = false
      const result = await priceCart(
        current,
        coupon,
        async (body) => {
          const guest = picked ? { ...body, shipping_address: { region: picked } } : body
          if (token && !ended) {
            const answer = await fetchQuote(ctx, credit ? { ...guest, use_credit: true } : guest, undefined, token)
            if (answer.ok || (answer.status !== 401 && answer.code !== 'credit_requires_account')) return answer
            // The session ended: priced as a guest from here, and the name and phone are asked again.
            ended = true
          }
          return fetchQuote(ctx, guest)
        },
        friendRef.current,
      )
      if (ended && tokenRef.current === token) {
        endSession()
        setAlert({ text: copy.sessionEnded, whatsapp: false, signIn: true })
      }
      if (id !== requestId.current) return
      setBusy(false)

      if (result.status === 'priced') {
        const lowered = Object.entries(result.quantities)
        if (lowered.length && !fixed.current) {
          own(() => {
            for (const [key, quantity] of lowered) {
              const line = current.find((l) => lineKey(l) === key)
              if (line)
                setLineQuantity(
                  window,
                  storageScope(window),
                  { product_id: line.product_id, variant_id: line.variant_id ?? null },
                  quantity,
                )
            }
          })
          setLines(readCart(window, storageScope(window)))
        }
        setAnnounce(opts.couponJustTried && !result.couponIssue ? copy.couponApplied : copy.totalUpdated)
      }
      if ((result.status === 'priced' || result.status === 'all_unavailable') && coupon) {
        if (result.couponIssue) {
          own(() => keepCoupon(null))
          setAppliedCoupon(null)
          setCouponError(result.couponIssue.message)
        } else if (result.status === 'priced') {
          own(() => keepCoupon(coupon))
          setAppliedCoupon(coupon)
          setCouponError(null)
          if (friendRef.current) {
            // A coupon and a friend's code never go together: the coupon wins.
            forgetFriend()
            setFriendNote(copy.couponOverFriend)
          }
        }
      }
      if ((result.status === 'priced' || result.status === 'all_unavailable') && result.referralIssue) {
        forgetFriend()
        setFriendNote(result.referralIssue.message)
      }
      setPriced(result)
    },
    [ctx, copy, keepCoupon],
  )

  // First read: the draft, the cart, the regions; then changes to the cart from other tabs.
  useEffect(() => {
    if (closed) return
    const draft = draftRead() as FormValues
    const coupon = savedCoupon()
    const current = linesNow()
    /* eslint-disable react-hooks/set-state-in-effect -- the browser's storage is only readable after hydration */
    setValues(draft)
    setLines(current)
    setAppliedCoupon(coupon)
    setCouponInput(coupon ?? '')
    if (zone.current) {
      const open = bookingDays(new Date(), zone.current.timeZone)
      setDays(open)
      setDay(open[0]?.date ?? null)
    }
    const signedIn = readSession(window, storageScope(window))
    tokenRef.current = signedIn?.token ?? null
    setSession(signedIn)
    /* eslint-enable react-hooks/set-state-in-effect */
    draftHadAddress.current = PARTS.some((part) => {
      const typed = draft[`address.${part}`]
      return typeof typed === 'string' && typed.trim() !== ''
    })
    const stopSession = subscribeSession(window, storageScope(window), () => {
      const now = readSession(window, storageScope(window))
      tokenRef.current = now?.token ?? null
      setSession(now)
    })

    const savedRegion = typeof draft.region === 'string' && draft.region ? draft.region : null
    const regionsCall = fetchRegions(ctx).then((result) => {
      const found = result.ok ? result.data : null
      setRegions(found)
      setRegionsReady(true)
      return found
    })
    if (savedRegion) {
      // A region from the draft counts only in a zones store: wait for the mode before pricing with it.
      void regionsCall.then((found) => {
        region.current =
          found?.mode === 'zones' && found.regions.some((r) => r.code === savedRegion) ? savedRegion : null
        if (current.length) void price(current, coupon)
      })
    } else if (current.length) {
      void price(current, coupon)
    }

    const stop = subscribeCart(window, storageScope(window), (next) => {
      if (ownWrite.current || fixed.current) return
      const nextCoupon = savedCoupon()
      setLines(next)
      setAppliedCoupon(nextCoupon)
      if (next.length) void price(next, nextCoupon)
    })
    return () => {
      stop()
      stopSession()
      if (draftTimer.current) clearTimeout(draftTimer.current)
    }
  }, [closed, ctx, price, savedCoupon, linesNow, draftRead])

  /** A saved address into the address fields (null: empty them, «new address»); the governorate reprices. */
  const fillAddress = useCallback(
    (address: CustomerAddress | null, known: ShippingRegions | null) => {
      setPicked(address?.id ?? '')
      const code = usableRegion(address, known)
      setValues((before) => {
        const next: FormValues = { ...before }
        for (const part of PARTS) next[`address.${part}`] = address?.[part] ?? ''
        if (known?.mode === 'zones') next.region = code ?? ''
        saveDraft(window, storageScope(window), draftOf(next as Record<string, string | boolean>))
        return next
      })
      setErrors((before) => {
        const next = { ...before }
        for (const part of PARTS) delete next[`address.${part}`]
        delete next.region
        return next
      })
      if (known?.mode === 'zones') {
        region.current = code
        const current = linesNow()
        if (current.length) void price(current, savedCoupon())
      }
    },
    [price, savedCoupon, linesNow, draftOf],
  )

  // Signed in: the address book, once the regions are known; the default fills an empty address the first time.
  const sessionToken = session?.token ?? null
  useEffect(() => {
    if (!sessionToken || !regionsReady) return
    let live = true
    void listAddresses(ctx, sessionToken).then((result) => {
      if (!live || !result.ok) return
      setBook(result.data)
      if (autoPicked.current) return
      autoPicked.current = true
      const preferred = result.data.find((a) => a.is_default) ?? null
      if (preferred && !draftHadAddress.current) fillAddress(preferred, regions)
    })
    return () => {
      live = false
    }
  }, [ctx, sessionToken, regionsReady, regions, fillAddress])

  /** Not signed in any more: the name and phone are asked again, and there is no credit to use. */
  function endSession() {
    clearSession(window, storageScope(window))
    tokenRef.current = null
    creditRef.current = false
    setUseCredit(false)
    setSession(null)
    setBook(null)
    autoPicked.current = false
  }

  /** The friend's code is gone for good: from the cookie and from every reprice. */
  function forgetFriend() {
    forgetFriendCode()
    friendRef.current = null
  }

  /** «Not you?», or a 401 on the order: signed out, then priced again as a guest. */
  const dropSession = () => {
    endSession()
    const current = linesNow()
    if (current.length) void price(current, savedCoupon())
  }

  const removeFriend = () => {
    forgetFriend()
    setFriendNote(null)
    if (lines?.length) void price(linesNow(), appliedCoupon)
  }

  const toggleCredit = (use: boolean) => {
    creditRef.current = use
    setUseCredit(use)
    if (lines?.length) void price(linesNow(), appliedCoupon)
  }

  const notYou = () => {
    const old = sessionToken
    if (picked) fillAddress(null, regions)
    dropSession()
    // Best effort: the session is gone from this browser either way.
    if (old) void logout(ctx, old)
  }

  const quote = priced?.status === 'priced' ? priced.quote : null
  const requiresShipping = quote?.requires_shipping ?? true
  const allFields = useMemo(
    () =>
      buildForm({
        form: shop.checkoutForm,
        checkoutFields: shop.checkoutFields,
        requiresShipping,
        regions,
        consentLabel: shop.consentText || copy.consent,
        fallbackLabels: copy.fallback,
      }),
    [shop.checkoutForm, shop.checkoutFields, shop.consentText, requiresShipping, regions, copy],
  )
  // Signed in, the name and phone are the account's: not asked (spec 2026-12-16 §10).
  const fields = useMemo(() => {
    const asked = session ? allFields.filter((f) => f.id !== 'name' && f.id !== 'phone') : allFields
    if (!booking) return asked
    // The appointment line fills the notes: never required, and room is kept for it.
    return asked.map((f) =>
      f.id === 'customer_notes' ? { ...f, required: false, maxLength: NOTES_MAX - NOTE_ROOM } : f,
    )
  }, [allFields, session, booking])

  const setValue = (id: FieldId, value: string | boolean) => {
    const next = { ...values, [id]: value }
    setValues(next)
    if (errors[id]) setErrors((before) => ({ ...before, [id]: undefined }))
    if (draftTimer.current) clearTimeout(draftTimer.current)
    draftTimer.current = setTimeout(
      () => saveDraft(window, host(), draftOf(next as Record<string, string | boolean>)),
      DRAFT_MS,
    )
    if (id === 'region') {
      region.current = typeof value === 'string' && value ? value : null
      if (lines?.length) void price(lines, appliedCoupon)
    }
  }

  const applyCoupon = () => {
    const code = couponInput.trim()
    if (!code || !lines) return
    setCouponError(null)
    void price(linesNow(), code, { couponJustTried: true })
  }

  const removeCoupon = () => {
    own(() => keepCoupon(null))
    setAppliedCoupon(null)
    setCouponInput('')
    if (lines?.length) void price(linesNow(), null)
  }

  // A message from placing the order takes the focus, so it is read out.
  useEffect(() => {
    if (alert) alertRef.current?.focus()
  }, [alert])

  const release = () => {
    inFlight.current = false
    setPlacing(false)
  }

  const holidayText = () => {
    const until = shop.holiday.until
      ? new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(shop.holiday.until))
      : null
    return until ? fill(copy.holiday, { until }) : copy.messages.holiday
  }

  const placed = (order: { number: number; tracking_token: string; placed_at: string }) => {
    if (draftTimer.current) clearTimeout(draftTimer.current)
    const host = storageScope(window)
    own(() => {
      // A booking leaves the cart alone.
      if (!fixed.current)
        removeLines(
          window,
          host,
          readCart(window, host).map((l) => ({ product_id: l.product_id, variant_id: l.variant_id ?? null })),
        )
      // Only a code that went with the order is used up; while coupons are off it waits for them to come back.
      if (shop.coupons) keepCoupon(null)
    })
    forgetFriendCode()
    // The draft is the checkout's too: a booking leaves it for the cart's order.
    if (!fixed.current) clearDraft(window, host)
    forgetAttempt(window, host)
    rememberOrder(window, host, {
      number: order.number,
      tracking_token: order.tracking_token,
      placed_at: order.placed_at,
    })
    navigate(`${localizedHref(locale, `/orders/track/${encodeURIComponent(order.tracking_token)}`)}?placed=1`)
  }

  /** One attempt: the saved proof for this number if any, the attempt's key, the request, then what the answer says. */
  const send = async (body: PlaceOrderInput, keyRenewed = false): Promise<void> => {
    inFlight.current = true
    setPlacing(true)
    setAlert(null)
    const host = storageScope(window)
    const phone = body.customer?.phone ?? ''
    const remembered = proofInMemory.current
    const proof =
      readPhoneProof(window, host, phone) ??
      (remembered && phone && remembered.phones.includes(normalizePhone(phone)) ? remembered.token : null)
    const full: PlaceOrderInput = proof ? { ...body, phone_verification_token: proof } : body
    const key = attemptKey(window, host, fingerprint(full))
    const token = session?.token ?? null
    const result = await placeOrder(ctx, full, key, token)
    if (!result.ok && result.code === 'referral_invalid') {
      // The friend's code stopped working after the quote: the total changed, so the shopper looks again.
      forgetFriend()
      setFriendNote(result.message || null)
      setAlert({ text: copy.friendRefused, whatsapp: false })
      void price(linesNow(), appliedCoupon)
      release()
      return
    }
    if (token && !result.ok && (result.status === 401 || result.code === 'credit_requires_account')) {
      // Nothing was saved: the session ended. Ask for the name and phone again, or sign in and come back.
      dropSession()
      setAlert({ text: copy.sessionEnded, whatsapp: false, signIn: true })
      release()
      return
    }
    const step = nextStep(result, phone)

    switch (step.kind) {
      case 'done':
        placed(step.order)
        return // stays busy: the page is leaving
      case 'verify':
        pending.current = body
        setVerifyPhone(step.phone)
        return // stays busy while the code screen is open
      case 'proof_expired':
        clearPhoneProof(window, host)
        proofInMemory.current = null
        pending.current = body
        setVerifyPhone(phone)
        return
      case 'new_key':
        forgetAttempt(window, host)
        if (!keyRenewed) return send(body, true)
        setAlert({ text: copy.messages.generic, whatsapp: false })
        break
      case 'fields': {
        setErrors(step.byField)
        const first = fields.find((f) => step.byField[f.id])
        if (step.general.length || !first)
          setAlert({ text: step.general.join(' ') || copy.messages.generic, whatsapp: false })
        else document.getElementById(fieldDomId(first.id))?.focus()
        break
      }
      case 'reprice':
        setAlert({ text: copy.repriced, whatsapp: false })
        void price(linesNow(), appliedCoupon)
        break
      case 'coupon':
        own(() => keepCoupon(null))
        setAppliedCoupon(null)
        setCouponInput('')
        setCouponError(step.message || null)
        setAlert({ text: step.message || copy.repriced, whatsapp: false })
        void price(linesNow(), null)
        break
      case 'retry':
        setAlert({ text: copy.messages.network, whatsapp: false })
        break
      case 'stop': {
        const text = step.message === 'holiday' ? holidayText() : step.serverMessage || copy.messages[step.message]
        if (step.message === 'regionInvalid' || step.message === 'regionNotServed') {
          setErrors((before) => ({ ...before, region: copy.messages[step.message] }))
        }
        setAlert({ text, whatsapp: step.message === 'notAccepted' && !!shop.whatsapp })
        break
      }
    }
    release()
  }

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (inFlight.current) return
    if (trap.current?.value) {
      // A robot filled the hidden field: look busy, send nothing.
      inFlight.current = true
      setPlacing(true)
      return
    }
    // The days were worked out when the page opened: an hour that has started since is no longer bookable.
    const open = zone.current ? bookingDays(new Date(), zone.current.timeZone) : days
    const stillOpen = !!day && hour !== null && !!open.find((d) => d.date === day)?.hours.includes(hour)
    if (booking && !stillOpen) {
      if (day && hour !== null) {
        setDays(open)
        setDay(open.some((d) => d.date === day) ? day : (open[0]?.date ?? null))
        setHour(null)
      }
      setSlotError(copy.chooseSlot)
      // After the refreshed hours render, when they changed.
      setTimeout(() => document.querySelector<HTMLButtonElement>(`#${HOURS_ID} button`)?.focus(), 0)
      return
    }
    const missing = missingRequired(fields, values)
    if (missing.length) {
      setErrors(Object.fromEntries(missing.map((id) => [id, copy.requiredField])))
      document.getElementById(fieldDomId(missing[0]!))?.focus()
      return
    }
    const body = toOrderBody({
      fields,
      values,
      items: linesNow(),
      coupon: appliedCoupon,
      signedIn: !!session,
    })
    if (booking && day && hour !== null) {
      // The time rides on the notes until the backend books (backend-requests §6), even where the form hides them.
      body.customer_notes = [appointmentNote(day, hour, locale), body.customer_notes].filter(Boolean).join('\n')
    }
    if (session && creditRef.current) body.use_credit = true
    if (quote?.referral_code) body.referral_code = quote.referral_code
    void send(body)
  }

  const verified = (proof: PhoneProof) => {
    const typed = typeof values.phone === 'string' ? normalizePhone(values.phone) : ''
    savePhoneProof(window, storageScope(window), {
      phone: proof.phone,
      typed,
      token: proof.verification_token,
      expires_at: proof.expires_at,
    })
    // Also kept in memory: a browser that refuses to save it must not send the shopper back to the code screen.
    proofInMemory.current = { phones: [typed, normalizePhone(proof.phone)], token: proof.verification_token }
    const body = pending.current
    // The screen was closed while the code was checked: another request may hold the lock now. Leave it alone.
    if (!body) return
    setVerifyPhone(null)
    pending.current = null
    void send(body)
  }

  const reloadRegions = async () => {
    const result = await fetchRegions(ctx)
    if (result.ok) setRegions(result.data)
  }

  const closeCode = () => {
    setVerifyPhone(null)
    pending.current = null
    release()
  }

  const money = (minor: number) => formatMoney(minor, quote?.currency ?? 'EGP', locale)

  if (closed) {
    const until = shop.holiday.until
      ? new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(shop.holiday.until))
      : null
    return (
      <div className="plt-page plt-checkout plt-cart--empty">
        <h1 className="plt-cart__title">{copy.title}</h1>
        <p>{shop.holiday.stopOrders ? (until ? fill(copy.holiday, { until }) : copy.holidayNoDate) : copy.closed}</p>
        {shop.holiday.stopOrders && shop.holiday.message ? <p className="plt-note">{shop.holiday.message}</p> : null}
        <a className="plt-button" href={localizedHref(locale, '/')}>
          {copy.backToShop}
        </a>
      </div>
    )
  }

  if (lines === null || !regionsReady || (priced === null && lines.length > 0)) {
    return <p className="plt-cart__loading" data-plt-waiting="">{copy.loading}</p>
  }

  if (lines.length === 0) {
    return (
      <div className="plt-page plt-checkout plt-cart--empty">
        <h1 className="plt-cart__title">{copy.title}</h1>
        <p>{booking ? copy.noService : copy.empty}</p>
        <a className="plt-button" href={localizedHref(locale, '/')}>
          {copy.backToShop}
        </a>
      </div>
    )
  }

  const issues = priced && (priced.status === 'priced' || priced.status === 'all_unavailable') ? priced.issues : {}
  const unavailable = lines.filter((l) => issues[lineKey(l)]?.kind === 'unavailable')
  const regionRequired = quote?.shipping?.basis === 'region_required'
  const codRefused = quote?.shipping?.cod === 'not_allowed'
  const minOrderLeft = quote?.min_order_remaining?.state === 'remaining' ? quote.min_order_remaining.amount : 0
  const canPlace =
    !!quote &&
    !busy &&
    !regionRequired &&
    !codRefused &&
    minOrderLeft === 0 &&
    unavailable.length === 0 &&
    quote.can_place !== false
  const cartHref = booking ? booking.backHref : localizedHref(locale, '/cart')
  // Booking: the appointment is the first section.
  const first = booking ? 2 : 1

  const sections = SECTIONS.map((s) => ({ ...s, fields: fields.filter((f) => f.section === s.key) })).filter(
    (s) => s.fields.length,
  )

  return (
    <div className="plt-page plt-checkout">
      <h1 className="plt-cart__title">{copy.title}</h1>
      <p role="status" aria-live="polite" className="plt-sr-only">
        {announce}
      </p>
      <nav className="plt-steps" aria-label={copy.stepsLabel}>
        <ol>
          {booking ? null : (
            <li className="plt-steps__item plt-steps__item--done">
              <a href={cartHref}>
                <span className="plt-steps__num" aria-hidden="true">
                  1
                </span>
                <span>{copy.stepCart}</span>
              </a>
            </li>
          )}
          <li className="plt-steps__item plt-steps__item--current" aria-current="step">
            <span className="plt-steps__num" aria-hidden="true">
              {booking ? 1 : 2}
            </span>
            <span>{copy.stepDetails}</span>
          </li>
          <li className="plt-steps__item">
            <span className="plt-steps__num" aria-hidden="true">
              {booking ? 2 : 3}
            </span>
            <span>{copy.stepConfirm}</span>
          </li>
        </ol>
      </nav>

      <div className="plt-cart__layout plt-checkout__layout">
        <form id="plt-checkout-form" className="plt-checkout__form" noValidate onSubmit={submit}>
          {booking ? (
            <BookingPicker
              number={1}
              days={days}
              day={day}
              hour={hour}
              error={slotError}
              locale={locale}
              copy={copy}
              onDay={(date) => {
                setDay(date)
                setHour(null)
              }}
              onHour={(h) => {
                setHour(h)
                setSlotError(null)
              }}
            />
          ) : null}
          {sections.map((section, index) => {
            const number = index + first
            return (
              <section key={section.key} className="plt-checkout__section" aria-labelledby={`plt-sec-${section.key}`}>
                <h2 id={`plt-sec-${section.key}`} className="plt-checkout__heading">
                  <span className="plt-checkout__num" aria-hidden="true">
                    {number}
                  </span>
                  {copy[section.title] as string}
                  {section.key === 'extra' ? <span className="plt-checkout__aside">{copy.extraNote}</span> : null}
                </h2>
                <div className="plt-checkout__fields">
                  {section.key === 'contact' && session ? (
                    <div className="plt-checkout__who">
                      <WhoOrders
                        template={copy.signedInAs}
                        name={session.customer.name}
                        phone={session.customer.phone_display}
                      />
                      <button type="button" className="plt-link" onClick={notYou}>
                        {copy.notYou}
                      </button>
                    </div>
                  ) : null}
                  {section.key === 'address' && book && book.length > 0 ? (
                    <div className="plt-field plt-checkout__saved">
                      <label htmlFor="plt-saved-address" className="plt-field__label">
                        {copy.savedAddresses}
                      </label>
                      <select
                        id="plt-saved-address"
                        className="plt-input plt-select"
                        value={picked}
                        onChange={(e) => fillAddress(book.find((a) => a.id === e.target.value) ?? null, regions)}
                      >
                        {book.map((a) => (
                          <option key={a.id} value={a.id}>
                            {[a.label, a.street, a.city].filter(Boolean).join(' — ')}
                          </option>
                        ))}
                        <option value="">{copy.newAddress}</option>
                      </select>
                    </div>
                  ) : null}
                  {section.fields.map((field) => (
                    <Field
                      key={field.id}
                      field={field}
                      value={values[field.id]}
                      error={errors[field.id]}
                      country={shop.country}
                      words={{ optional: copy.optional, choose: copy.choose }}
                      onChange={setValue}
                    />
                  ))}
                  {section.key === 'contact' ? (
                    // A trap for robots: people never see it, so it stays empty for them. Never sent.
                    <div className="plt-hp" aria-hidden="true">
                      <label>
                        Website
                        <input ref={trap} type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
                      </label>
                    </div>
                  ) : null}
                </div>
              </section>
            )
          })}
          <section className="plt-checkout__section" aria-labelledby="plt-sec-payment">
            <h2 id="plt-sec-payment" className="plt-checkout__heading">
              <span className="plt-checkout__num" aria-hidden="true">
                {sections.length + first}
              </span>
              {copy.payment}
            </h2>
            <label className="plt-pay">
              <input type="radio" name="payment_method" value="cod" defaultChecked />
              <span className="plt-pay__body">
                <span className="plt-pay__title">{copy.cod}</span>
                <span className="plt-pay__hint">{copy.codHint}</span>
              </span>
            </label>
          </section>
        </form>

        <Summary
          quote={quote}
          busy={busy}
          copy={copy}
          money={money}
          coupon={
            priced?.status === 'winding_down' || !shop.coupons
              ? null
              : {
                  input: couponInput,
                  applied: appliedCoupon,
                  error: couponError,
                  onInput: setCouponInput,
                  onApply: applyCoupon,
                  onRemove: removeCoupon,
                }
          }
          friend={{ code: quote?.referral_code ?? null, note: friendNote, onRemove: removeFriend }}
          credit={
            session && quote && (quote.credit_balance ?? 0) > 0
              ? { balance: quote.credit_balance ?? 0, using: useCredit, onToggle: toggleCredit }
              : null
          }
        >
          {priced?.status === 'winding_down' ? <p className="plt-alert">{copy.windingDown}</p> : null}
          {priced?.status === 'failed' ? (
            <div className="plt-alert">
              <p>{priced.message || copy.failed}</p>
              <button
                type="button"
                className="plt-button plt-button--quiet"
                onClick={() => void price(lines, appliedCoupon)}
              >
                {copy.retry}
              </button>
            </div>
          ) : null}
          {codRefused ? <p className="plt-alert">{copy.codNotAllowed}</p> : null}
          {regionRequired && regions?.mode !== 'zones' ? (
            // The quote wants a governorate but the list did not load: offer it again rather than a dead end.
            <div className="plt-alert plt-checkout__blocker">
              <p>{copy.regionsFailed}</p>
              <button type="button" className="plt-button plt-button--quiet" onClick={() => void reloadRegions()}>
                {copy.regionsRetry}
              </button>
            </div>
          ) : null}
          {minOrderLeft > 0 || unavailable.length > 0 || priced?.status === 'all_unavailable' ? (
            <div className="plt-note plt-checkout__blocker">
              {minOrderLeft > 0 ? <p>{fill(copy.minOrderLeft, { amount: money(minOrderLeft) })}</p> : null}
              {unavailable.length > 0 || priced?.status === 'all_unavailable' ? <p>{copy.unavailableInCart}</p> : null}
              <a className="plt-button plt-button--quiet" href={cartHref}>
                {copy.backToCart}
              </a>
            </div>
          ) : null}
          {alert ? (
            <div ref={alertRef} role="alert" tabIndex={-1} className="plt-alert plt-checkout__alert">
              <p>{alert.text}</p>
              {alert.signIn ? (
                <a href={`${localizedHref(locale, '/account/login')}?next=checkout`}>{copy.signIn}</a>
              ) : null}
              {alert.whatsapp && shop.whatsapp ? (
                <a href={`https://wa.me/${shop.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">
                  {copy.whatsapp}
                </a>
              ) : null}
            </div>
          ) : null}
          <button
            type="submit"
            form="plt-checkout-form"
            className="plt-button plt-button--wide"
            disabled={!canPlace || placing}
            aria-busy={placing || undefined}
          >
            {placing ? copy.placing : copy.placeOrder}
          </button>
        </Summary>
      </div>
      <OtpDialog
        phone={verifyPhone}
        dial={dialCode(shop.country)}
        ctx={ctx}
        copy={copy}
        onVerified={verified}
        phoneFieldId={fieldDomId('phone')}
        onChangePhone={closeCode}
        onClose={closeCode}
      />
    </div>
  )
}

/** «Ordering as {name} · {phone}», the number kept left to right inside Arabic. */
function WhoOrders({ template, name, phone }: { template: string; name: string; phone: string }) {
  const [before, after = ''] = fill(template, { name, phone: '{phone}' }).split('{phone}')
  return (
    <span>
      {before}
      <bdi dir="ltr">{phone}</bdi>
      {after}
    </span>
  )
}
