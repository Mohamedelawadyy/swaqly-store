import { splitLocalePath, type Locale } from '@/core'

export const DEVICE_COOKIE = 'sq_did'
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])
/** Vercel's own addresses (production and previews) name no store: they show DEV_STORE, like localhost. */
const VERCEL_HOST = /\.vercel\.app$/
const HOST = /^[a-z0-9.-]+$/i
/** GET /storefront/render refuses a longer path with 422 validation_failed, which would draw a blank page. */
export const MAX_PATH = 500

export interface Incoming {
  host: string
  pathname: string
  cookies: Map<string, string>
}

export interface Resolved {
  store: string
  locale: Locale
  /** The storefront path, without the language prefix: what GET /storefront/render takes. */
  path: string
  /** The internal route: /{locale}/{store}{path}. */
  rewriteTo: string
  setCookies: Array<[string, string]>
}

function newDeviceId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_')
}

/** Host → store, path → language, and a device id for the backend's per-device limits. */
export function resolveIncoming(incoming: Incoming, env: { DEV_STORE?: string }): Resolved {
  const hostname = incoming.host.replace(/:\d+$/, '').toLowerCase()
  const store = (LOCAL_HOSTS.has(hostname) || VERCEL_HOST.test(hostname)) && env.DEV_STORE ? env.DEV_STORE : hostname
  if (!HOST.test(store)) throw new Error(`unusable host: ${incoming.host}`)

  try {
    decodeURI(incoming.pathname)
  } catch {
    throw new Error(`malformed path: ${incoming.pathname}`)
  }
  const { locale, path } = splitLocalePath(incoming.pathname)
  if (decodeURI(path).length > MAX_PATH) throw new Error(`path over ${MAX_PATH} characters`)
  const rewriteTo = `/${locale}/${store}${path === '/' ? '' : path}`
  const setCookies: Array<[string, string]> = incoming.cookies.has(DEVICE_COOKIE) ? [] : [[DEVICE_COOKIE, newDeviceId()]]
  return { store, locale, path, rewriteTo, setCookies }
}

/**
 * The Cookie header for the rewritten request: what the browser sent plus the cookies set on this response, so the
 * page sees a device id made on this very visit (the browser only sends it from the next request on).
 */
export function forwardedCookieHeader(original: string | null, set: Array<[string, string]>): string {
  return [original, ...set.map(([name, value]) => `${name}=${value}`)].filter(Boolean).join('; ')
}
