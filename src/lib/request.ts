import { linkableHost, splitLocalePath, type Locale } from '@/core'

export const DEVICE_COOKIE = 'sq_did'
/** A friend's invite code from ?ref= (spec 2026-12-17 §7), kept until checkout. Readable by the page: it is no secret. */
export const REF_COOKIE = 'souqly_ref'
export const REF_DAYS = 30
/** The merchant's preview token (frontend guide 20.15), kept here after ?preview_token= opened the store. */
export const PREVIEW_COOKIE = 'sq_preview'
/** How the proxy hands the token to the page; a browser's own header of this name is dropped. */
export const PREVIEW_HEADER = 'x-souqly-preview'
/** What a preview token looks like ("pv1.{payload}.{random}.{signature}"); anything else is ignored. */
export const PREVIEW_TOKEN = /^pv1\.[A-Za-z0-9._-]{1,1020}$/
/** The store a Vercel or local address shows, kept here after ?store= named it (until stores have their own domain). */
export const STORE_COOKIE = 'sq_store'
export const STORE_DAYS = 30
/** A store slug as the backend makes them; anything else in ?store= or the cookie is ignored. */
export const STORE_SLUG = /^[a-z0-9-]{3,63}$/
/** What a friend's code looks like; anything else in ?ref= or the cookie is ignored. */
export const REF = /^[A-Za-z0-9]{4,32}$/
/** Vercel's own addresses (production and previews): a copy of the store, kept out of search engines. */
const VERCEL_HOST = /\.vercel\.app$/
const HOST = /^[a-z0-9.-]+$/i
/** GET /storefront/render refuses a longer path with 422 validation_failed, which would draw a blank page. */
export const MAX_PATH = 500

export interface Incoming {
  host: string
  pathname: string
  cookies: Map<string, string>
  /** The query string ("?ref=…"), when there is one. */
  search?: string
}

export interface Resolved {
  store: string
  locale: Locale
  /** The storefront path, without the language prefix: what GET /storefront/render takes. */
  path: string
  /** The internal route: /{locale}/{store}{path}. */
  rewriteTo: string
  setCookies: Array<[string, string]>
  /** The address without ?preview_token= and ?store=, when it had one: answer with a redirect there. */
  redirectTo: string | null
  /** The preview token this visit carries (a usable one from the link, else the cookie's), or null. */
  preview: string | null
  /** Cookies to clear on this answer: a preview cookie that a broken link ended, or that holds no token. */
  clearCookies: string[]
  /** False on Vercel's own addresses: a copy of a store that search engines must leave out. */
  indexable: boolean
}

/** Vercel's own addresses show a store that has its own domain: a duplicate, kept out of search engines. */
export function indexableHost(host: string): boolean {
  return !VERCEL_HOST.test(host.replace(/:\d+$/, '').toLowerCase())
}

function newDeviceId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
}

/** Host → store, path → language, and a device id for the backend's per-device limits. */
export function resolveIncoming(incoming: Incoming, env: { DEV_STORE?: string }): Resolved {
  const hostname = incoming.host.replace(/:\d+$/, '').toLowerCase()
  const query = new URLSearchParams(incoming.search ?? '')
  // Vercel's and local addresses name no store: ?store= (then its cookie) does, else DEV_STORE. A real domain is its store.
  const linkable = linkableHost(hostname)
  const previous = linkable ? (slug(incoming.cookies.get(STORE_COOKIE)) ?? env.DEV_STORE ?? null) : null
  let linked: string | null = null
  let redirect = false
  if (linkable && query.has('store')) {
    linked = slug(query.get('store'))
    query.delete('store')
    redirect = true
  }
  const store = linkable ? (linked ?? previous ?? hostname) : hostname
  if (!HOST.test(store)) throw new Error(`unusable host: ${incoming.host}`)

  try {
    decodeURI(incoming.pathname)
  } catch {
    throw new Error(`malformed path: ${incoming.pathname}`)
  }
  const { locale, path } = splitLocalePath(incoming.pathname)
  if (decodeURI(path).length > MAX_PATH) throw new Error(`path over ${MAX_PATH} characters`)
  const rewriteTo = `/${locale}/${store}${path === '/' ? '' : path}`
  const setCookies: Array<[string, string]> = incoming.cookies.has(DEVICE_COOKIE)
    ? []
    : [[DEVICE_COOKIE, newDeviceId()]]
  if (linked) setCookies.push([STORE_COOKIE, linked])
  const ref = query.get('ref')
  if (ref && REF.test(ref)) setCookies.push([REF_COOKIE, ref.toUpperCase()])

  const saved = incoming.cookies.get(PREVIEW_COOKIE)
  let preview = usable(saved)
  let fresh: string | null = null
  if (query.has('preview_token')) {
    fresh = usable(query.get('preview_token'))
    if (fresh) setCookies.push([PREVIEW_COOKIE, fresh])
    preview = fresh
    query.delete('preview_token')
    redirect = true
  }
  // Another store's token would only show «the preview link has expired» here: switching store ends that preview.
  if (linked && linked !== previous && !fresh) preview = null
  const rest = query.toString()
  const redirectTo = redirect ? incoming.pathname + (rest ? `?${rest}` : '') : null
  // A broken link ends the preview, as this visit shows: otherwise the next page would bring the old draft back.
  const clearCookies = saved !== undefined && preview === null ? [PREVIEW_COOKIE] : []
  return {
    store,
    locale,
    path,
    rewriteTo,
    setCookies,
    redirectTo,
    preview,
    clearCookies,
    indexable: indexableHost(incoming.host),
  }
}

const slug = (value: string | null | undefined): string | null => {
  const lower = value?.toLowerCase()
  return lower && STORE_SLUG.test(lower) ? lower : null
}

const usable = (token: string | null | undefined): string | null => (token && PREVIEW_TOKEN.test(token) ? token : null)

/**
 * The Cookie header for the rewritten request: what the browser sent plus the cookies set on this response, so the
 * page sees a device id made on this very visit (the browser only sends it from the next request on).
 */
export function forwardedCookieHeader(original: string | null, set: Array<[string, string]>): string {
  return [original, ...set.map(([name, value]) => `${name}=${value}`)].filter(Boolean).join('; ')
}
