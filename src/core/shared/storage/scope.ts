/** The <meta name> the store layout writes the store into, for the browser code below. */
export const STORE_META = 'souqly-store'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])
const VERCEL_HOST = /\.vercel\.app$/

/** Local and Vercel addresses name no store: ?store= (then a cookie) or DEV_STORE picks it. Takes a host without port. */
export function linkableHost(hostname: string): boolean {
  const host = hostname.toLowerCase()
  return LOCAL_HOSTS.has(host) || VERCEL_HOST.test(host)
}

/**
 * What the browser keys a store's cart, sign-in, coupon and orders by. A store's own domain is one store: its host, as
 * always. A Vercel or local address shows many stores, so the store the page names is added.
 */
export function storageScope(target: Window): string {
  const { host, hostname } = target.location
  if (!linkableHost(hostname)) return host
  const store = target.document.querySelector(`meta[name="${STORE_META}"]`)?.getAttribute('content')
  return store ? `${host}/${store}` : host
}
